import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EvaluationStatus, UserStatus } from '@prisma/client';
import { AdminService } from '../admin/admin.service';
import type { AuditService } from '../audit/audit.service';
import type { PrismaService } from '../prisma/prisma.service';
import { AnalyticsService } from './analytics.service';
import { buildCsv, escapeCsvCell } from './csv.util';

describe('Phase 8 Analytics & Admin', () => {
  it('neutralizes CSV formula injection and escapes quotes/commas', () => {
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(escapeCsvCell('+cmd|calc')).toBe("'+cmd|calc");
    expect(escapeCsvCell('Hello, "World"')).toBe('"Hello, ""World"""');
    expect(buildCsv(['Name', 'Score'], [['Alice', 95]])).toBe('Name,Score\r\nAlice,95');
  });

  it('computes organization analytics aggregations and empty states safely', async () => {
    const prismaMock = {
      assessment: { count: jest.fn().mockResolvedValue(2) },
      assessmentInvitation: { count: jest.fn().mockResolvedValue(10) },
      assessmentAttempt: {
        count: jest.fn().mockResolvedValueOnce(8).mockResolvedValueOnce(6),
      },
      evaluation: {
        findMany: jest.fn().mockResolvedValue([
          { status: EvaluationStatus.COMPLETED, percentage: 80, passed: true, createdAt: new Date() },
          { status: EvaluationStatus.COMPLETED, percentage: 50, passed: false, createdAt: new Date() },
        ]),
      },
      aiUsageLog: { count: jest.fn().mockResolvedValue(14) },
    } as unknown as PrismaService;

    const service = new AnalyticsService(prismaMock);
    const result = await service.getOrganizationAnalytics('org-1', 30);

    expect(result.completionRate).toBe(75);
    expect(result.averageScore).toBe(65);
    expect(result.passFail[0].value).toBe(1);
    expect(result.passFail[1].value).toBe(1);
  });

  it('prevents Super Admin from suspending their own account', async () => {
    const service = new AdminService(
      {} as PrismaService,
      {} as AuditService,
      {} as ConfigService,
    );

    await expect(
      service.updateUserStatus('sa-1', UserStatus.SUSPENDED, 'sa-1'),
    ).rejects.toThrow(BadRequestException);
  });
});

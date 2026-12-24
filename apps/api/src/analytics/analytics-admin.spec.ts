import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EvaluationStatus, UserStatus } from '@prisma/client';
import { apiEnvSchema } from '@skillforge/validation';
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

  it('revokes all active refresh tokens when suspending a user', async () => {
    const updateMany = jest.fn().mockResolvedValue({ count: 2 });
    const prismaMock = {
      user: {
        findUnique: jest.fn().mockResolvedValue({ id: 'u-2' }),
        update: jest.fn().mockResolvedValue({
          id: 'u-2',
          email: 'u2@example.com',
          role: 'CANDIDATE',
          status: UserStatus.SUSPENDED,
          isActive: false,
        }),
      },
      refreshToken: { updateMany },
      $transaction: jest.fn(async (cb: (tx: unknown) => Promise<unknown>) => cb(prismaMock)),
    } as unknown as PrismaService;
    const audit = { record: jest.fn().mockResolvedValue(undefined) } as unknown as AuditService;

    const service = new AdminService(prismaMock, audit, {} as ConfigService);
    await service.updateUserStatus('u-2', UserStatus.SUSPENDED, 'sa-1');

    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'u-2', revokedAt: null },
      }),
    );
  });

  it('fails safe when production secrets are missing or identical', () => {
    const missing = apiEnvSchema.safeParse({ NODE_ENV: 'production' });
    expect(missing.success).toBe(false);

    const sameSecret = 'a'.repeat(40);
    const identical = apiEnvSchema.safeParse({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://u:p@localhost:5432/db',
      JWT_ACCESS_SECRET: sameSecret,
      JWT_REFRESH_SECRET: sameSecret,
    });
    expect(identical.success).toBe(false);
  });
});

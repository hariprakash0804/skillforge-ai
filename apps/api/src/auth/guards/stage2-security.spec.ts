import { ForbiddenException } from '@nestjs/common';
import {
  AttemptStatus,
  EvaluationStatus,
  MembershipStatus,
  UserRole,
} from '@prisma/client';
import { AdminController } from '../../admin/admin.controller';
import { AiController } from '../../ai/ai.controller';
import { AnalyticsController } from '../../analytics/analytics.controller';
import type { AuditService } from '../../audit/audit.service';
import { CandidateController } from '../../candidates/candidate.controller';
import type { EvaluationWorker } from '../../evaluation/evaluation-worker.service';
import { EvaluationService } from '../../evaluation/evaluation.service';
import type { ScoreAggregator } from '../../evaluation/score-aggregator.service';
import { HealthController } from '../../health/health.controller';
import { OrganizationsService } from '../../organizations/organizations.service';
import type { PrismaService } from '../../prisma/prisma.service';
import { AuthController } from '../auth.controller';

describe('Phase 13 Stage 2 — Security Hardening Regression Tests', () => {
  describe('EvaluationService active membership enforcement', () => {
    let evaluationService: EvaluationService;
    let prismaMock: {
      assessmentAttempt: { findUnique: jest.Mock };
      evaluation: { findUnique: jest.Mock };
      organizationMember: { findUnique: jest.Mock };
    };

    beforeEach(() => {
      prismaMock = {
        assessmentAttempt: { findUnique: jest.fn() },
        evaluation: { findUnique: jest.fn() },
        organizationMember: { findUnique: jest.fn() },
      };

      evaluationService = new EvaluationService(
        prismaMock as unknown as PrismaService,
        {} as unknown as EvaluationWorker,
        {} as unknown as ScoreAggregator,
        {} as unknown as AuditService,
      );
    });

    it('blocks SUSPENDED and REMOVED org members from triggering evaluation', async () => {
      prismaMock.assessmentAttempt.findUnique.mockResolvedValue({
        id: 'attempt-1',
        candidateId: 'candidate-1',
        status: AttemptStatus.SUBMITTED,
        totalMarks: 100,
        assessment: { id: 'assess-1', organizationId: 'org-a' },
      });

      for (const badStatus of [MembershipStatus.SUSPENDED, MembershipStatus.REMOVED]) {
        prismaMock.organizationMember.findUnique.mockResolvedValue({
          id: 'mem-1',
          organizationId: 'org-a',
          userId: 'former-recruiter',
          role: UserRole.RECRUITER,
          status: badStatus,
        });

        await expect(
          evaluationService.triggerEvaluation('attempt-1', {
            id: 'former-recruiter',
            email: 'former@org-a.com',
            role: UserRole.RECRUITER,
          }),
        ).rejects.toThrow(ForbiddenException);
      }
    });

    it('blocks SUSPENDED and REMOVED org members from reading evaluation details', async () => {
      prismaMock.evaluation.findUnique.mockResolvedValue({
        id: 'eval-1',
        attemptId: 'attempt-1',
        status: EvaluationStatus.COMPLETED,
        totalMarks: 100,
        obtainedMarks: 80,
        percentage: 80,
        passed: true,
        startedAt: new Date(),
        completedAt: new Date(),
        reviewedAt: null,
        reviewNotes: null,
        errorMessage: null,
        createdAt: new Date(),
        updatedAt: new Date(),
        questionEvaluations: [],
        attempt: {
          id: 'attempt-1',
          assessmentId: 'assess-1',
          candidateId: 'candidate-1',
          assessment: {
            id: 'assess-1',
            organizationId: 'org-a',
            title: 'Backend Test',
            passingMarks: 60,
          },
          candidate: {
            id: 'candidate-1',
            firstName: 'Ada',
            lastName: 'Lovelace',
            email: 'ada@example.com',
          },
        },
      });

      for (const badStatus of [MembershipStatus.SUSPENDED, MembershipStatus.REMOVED]) {
        prismaMock.organizationMember.findUnique.mockResolvedValue({
          id: 'mem-2',
          organizationId: 'org-a',
          userId: 'former-admin',
          role: UserRole.ORGANIZATION_ADMIN,
          status: badStatus,
        });

        await expect(
          evaluationService.getEvaluationById('eval-1', {
            id: 'former-admin',
            email: 'former-admin@org-a.com',
            role: UserRole.ORGANIZATION_ADMIN,
          }),
        ).rejects.toThrow(ForbiddenException);
      }
    });
  });

  describe('OrganizationsService self-PATCH bypass protection', () => {
    let orgService: OrganizationsService;
    let prismaMock: {
      organizationMember: { findFirst: jest.Mock; count: jest.Mock; update: jest.Mock };
      $transaction: jest.Mock;
    };

    beforeEach(() => {
      prismaMock = {
        organizationMember: {
          findFirst: jest.fn(),
          count: jest.fn(),
          update: jest.fn(),
        },
        $transaction: jest.fn(async (cb: (tx: unknown) => Promise<unknown>) => cb(prismaMock)),
      };
      orgService = new OrganizationsService(
        prismaMock as unknown as PrismaService,
        { record: jest.fn() } as unknown as AuditService,
      );
    });

    it('rejects self-removal via PATCH { status: REMOVED } with exact 403 message', async () => {
      prismaMock.organizationMember.findFirst.mockResolvedValue({
        id: 'mem-self',
        organizationId: 'org-1',
        userId: 'admin-1',
        role: UserRole.ORGANIZATION_ADMIN,
        status: MembershipStatus.ACTIVE,
      });

      await expect(
        orgService.updateMember(
          'org-1',
          'mem-self',
          { status: MembershipStatus.REMOVED },
          'admin-1',
        ),
      ).rejects.toThrow(new ForbiddenException('You cannot delete your own account.'));
      expect(prismaMock.organizationMember.update).not.toHaveBeenCalled();
    });

    it('rejects self-suspension via PATCH { status: SUSPENDED } with 403', async () => {
      prismaMock.organizationMember.findFirst.mockResolvedValue({
        id: 'mem-self',
        organizationId: 'org-1',
        userId: 'admin-1',
        role: UserRole.ORGANIZATION_ADMIN,
        status: MembershipStatus.ACTIVE,
      });

      await expect(
        orgService.updateMember(
          'org-1',
          'mem-self',
          { status: MembershipStatus.SUSPENDED },
          'admin-1',
        ),
      ).rejects.toThrow(new ForbiddenException('You cannot suspend your own account.'));
      expect(prismaMock.organizationMember.update).not.toHaveBeenCalled();
    });
  });

  describe('Route-specific rate-limit metadata', () => {
    it('applies SkipThrottle on health endpoint', () => {
      const skip = Reflect.getMetadata('THROTTLER:SKIPdefault', HealthController.prototype.check);
      expect(skip).toBe(true);
    });

    it('applies strict limits on auth, AI, and CSV export endpoints and generous limit on exam autosave', () => {
      expect(Reflect.getMetadata('THROTTLER:LIMITdefault', AuthController.prototype.register)).toBe(5);
      expect(Reflect.getMetadata('THROTTLER:LIMITdefault', AuthController.prototype.registerOrganization)).toBe(5);
      expect(Reflect.getMetadata('THROTTLER:LIMITdefault', AuthController.prototype.login)).toBe(10);
      expect(Reflect.getMetadata('THROTTLER:LIMITdefault', AuthController.prototype.loginOrganization)).toBe(10);
      expect(Reflect.getMetadata('THROTTLER:LIMITdefault', AuthController.prototype.forgotPassword)).toBe(5);
      expect(Reflect.getMetadata('THROTTLER:LIMITdefault', AiController.prototype.generateQuestions)).toBe(20);
      expect(Reflect.getMetadata('THROTTLER:LIMITdefault', AdminController.prototype.exportOrganizations)).toBe(10);
      expect(Reflect.getMetadata('THROTTLER:LIMITdefault', AnalyticsController.prototype.exportOrgEvaluations)).toBe(10);
      expect(Reflect.getMetadata('THROTTLER:LIMITdefault', CandidateController.prototype.saveAnswer)).toBe(180);
      expect(Reflect.getMetadata('THROTTLER:LIMITdefault', CandidateController.prototype.toggleFlag)).toBe(180);
    });
  });
});

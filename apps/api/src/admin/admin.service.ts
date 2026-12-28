import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  EvaluationJobStatus,
  EvaluationStatus,
  OrganizationStatus,
  UserRole,
  UserStatus,
} from '@prisma/client';
import { buildCsv } from '../analytics/csv.util';
import { AuditService } from '../audit/audit.service';
import { AlertingService } from '../observability/alerting.service';
import { ErrorTrackerService } from '../observability/error-tracker.service';
import { MetricsService } from '../observability/metrics.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly configService: ConfigService,
    @Optional() private readonly metricsService?: MetricsService,
    @Optional() private readonly alertingService?: AlertingService,
    @Optional() private readonly errorTracker?: ErrorTrackerService,
  ) {}

  async getPlatformOverview() {
    const [
      totalUsers,
      totalCandidates,
      totalRecruiters,
      totalOrganizations,
      activeOrganizations,
      totalAssessments,
      totalAttempts,
      completedEvaluations,
      failedJobs,
      aiUsageCount,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.count({ where: { role: UserRole.CANDIDATE } }),
      this.prisma.user.count({ where: { role: UserRole.RECRUITER } }),
      this.prisma.organization.count(),
      this.prisma.organization.count({ where: { status: OrganizationStatus.ACTIVE, deletedAt: null } }),
      this.prisma.assessment.count(),
      this.prisma.assessmentAttempt.count(),
      this.prisma.evaluation.count({ where: { status: EvaluationStatus.COMPLETED } }),
      this.prisma.evaluationJob.count({
        where: { status: { in: [EvaluationJobStatus.FAILED, EvaluationJobStatus.DEAD_LETTER] } },
      }),
      this.prisma.aiUsageLog.count(),
    ]);

    return {
      totalUsers,
      totalCandidates,
      totalRecruiters,
      totalOrganizations,
      activeOrganizations,
      totalAssessments,
      totalAttempts,
      completedEvaluations,
      failedJobs,
      aiUsageCount,
    };
  }

  async listOrganizations(search?: string, page = 1, limit = 20) {
    const skip = (Math.max(1, page) - 1) * Math.min(100, Math.max(1, limit));
    const take = Math.min(100, Math.max(1, limit));
    const where = search
      ? {
          OR: [
            { name: { contains: search, mode: 'insensitive' as const } },
            { slug: { contains: search, mode: 'insensitive' as const } },
          ],
        }
      : {};

    const [items, total] = await this.prisma.$transaction([
      this.prisma.organization.findMany({
        where,
        include: { _count: { select: { members: true, assessments: true } } },
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.organization.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      limit: take,
      totalPages: Math.max(1, Math.ceil(total / take)),
    };
  }

  async updateOrganizationStatus(
    orgId: string,
    status: OrganizationStatus,
    actorId: string,
  ) {
    const org = await this.prisma.organization.findUnique({ where: { id: orgId } });
    if (!org) throw new NotFoundException('Organization not found');

    const updated = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.organization.update({
        where: { id: orgId },
        data: {
          status,
          isActive: status === OrganizationStatus.ACTIVE,
          deletedAt: status === OrganizationStatus.ARCHIVED ? new Date() : null,
        },
      });
      await this.auditService.record(
        {
          organizationId: orgId,
          actorId,
          action: `ADMIN_ORGANIZATION_${status}`,
          entityType: 'Organization',
          entityId: orgId,
        },
        tx,
      );
      return saved;
    });

    return updated;
  }

  async listUsers(search?: string, role?: UserRole, status?: UserStatus, page = 1, limit = 20) {
    const skip = (Math.max(1, page) - 1) * Math.min(100, Math.max(1, limit));
    const take = Math.min(100, Math.max(1, limit));
    const where = {
      ...(role ? { role } : {}),
      ...(status ? { status } : {}),
      ...(search
        ? {
            OR: [
              { email: { contains: search, mode: 'insensitive' as const } },
              { firstName: { contains: search, mode: 'insensitive' as const } },
              { lastName: { contains: search, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        select: {
          id: true,
          email: true,
          firstName: true,
          lastName: true,
          role: true,
          status: true,
          isVerified: true,
          createdAt: true,
          _count: { select: { memberships: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      items,
      total,
      page,
      limit: take,
      totalPages: Math.max(1, Math.ceil(total / take)),
    };
  }

  async updateUserStatus(userId: string, status: UserStatus, actorId: string) {
    if (userId === actorId && status !== UserStatus.ACTIVE) {
      throw new BadRequestException('You cannot suspend or deactivate your own admin account');
    }

    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) throw new NotFoundException('User not found');

    const updated = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.user.update({
        where: { id: userId },
        data: {
          status,
          isActive: status === UserStatus.ACTIVE,
        },
        select: { id: true, email: true, role: true, status: true, isActive: true },
      });
      if (status !== UserStatus.ACTIVE) {
        // Immediately revoke all active refresh token sessions for suspended/inactive users
        await tx.refreshToken.updateMany({
          where: { userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      await this.auditService.record(
        {
          actorId,
          action: `ADMIN_USER_${status}`,
          entityType: 'User',
          entityId: userId,
        },
        tx,
      );
      return saved;
    });

    return updated;
  }

  async getPlatformMonitoring() {
    const dbStart = Date.now();
    const dbCheck = await this.prisma.checkConnection();
    const databaseLatencyMs = Date.now() - dbStart;
    const [queuedJobs, runningJobs, failedJobs, deadLetterJobs, activeLeases, oldestQueued] =
      await Promise.all([
        this.prisma.evaluationJob.count({ where: { status: EvaluationJobStatus.QUEUED } }),
        this.prisma.evaluationJob.count({ where: { status: EvaluationJobStatus.RUNNING } }),
        this.prisma.evaluationJob.count({ where: { status: EvaluationJobStatus.FAILED } }),
        this.prisma.evaluationJob.count({ where: { status: EvaluationJobStatus.DEAD_LETTER } }),
        this.prisma.evaluationJob.count({
          where: {
            status: EvaluationJobStatus.RUNNING,
            leaseExpiresAt: { gt: new Date() },
          },
        }),
        this.prisma.evaluationJob.findFirst({
          where: { status: EvaluationJobStatus.QUEUED },
          orderBy: { scheduledAt: 'asc' },
          select: { scheduledAt: true },
        }),
      ]);

    const oldestQueuedJobAgeSeconds = oldestQueued
      ? Math.max(0, Math.floor((Date.now() - oldestQueued.scheduledAt.getTime()) / 1000))
      : 0;
    const metricsSnapshot = this.metricsService?.getSnapshot() ?? null;
    const activeAlerts =
      metricsSnapshot && this.alertingService
        ? this.alertingService.evaluateSnapshot(metricsSnapshot)
        : [];
    const memory = process.memoryUsage();

    return {
      uptimeSeconds: Math.floor(process.uptime()),
      database: dbCheck.status,
      databaseLatencyMs,
      aiProvider: this.configService.get<string>('AI_PROVIDER') ?? 'mock',
      judge0Configured: Boolean(this.configService.get<string>('JUDGE0_API_URL')?.trim()),
      subsystems: {
        emailProvider: this.configService.get<string>('EMAIL_PROVIDER') ?? 'mock',
        storageProvider: this.configService.get<string>('STORAGE_PROVIDER') ?? 'local',
        clamavConfigured: Boolean(this.configService.get<string>('CLAMAV_HOST')?.trim()),
        aiProvider: this.configService.get<string>('AI_PROVIDER') ?? 'mock',
        judge0Configured: Boolean(this.configService.get<string>('JUDGE0_API_URL')?.trim()),
        errorTrackingConfigured: this.errorTracker?.isConfigured() ?? false,
      },
      queue: {
        queued: queuedJobs,
        running: runningJobs,
        failed: failedJobs,
        deadLetter: deadLetterJobs,
        activeLeases,
        oldestQueuedJobAgeSeconds,
      },
      ...(metricsSnapshot ? { httpMetrics: metricsSnapshot } : {}),
      alerting: {
        webhookConfigured: this.alertingService?.isWebhookConfigured() ?? false,
        activeAlerts,
      },
      memoryMb: {
        rss: Number((memory.rss / (1024 * 1024)).toFixed(1)),
        heapUsed: Number((memory.heapUsed / (1024 * 1024)).toFixed(1)),
        heapTotal: Number((memory.heapTotal / (1024 * 1024)).toFixed(1)),
      },
      timestamp: new Date().toISOString(),
    };
  }

  async exportOrganizationsCsv(): Promise<string> {
    const orgs = await this.prisma.organization.findMany({
      include: { _count: { select: { members: true, assessments: true } } },
      orderBy: { createdAt: 'desc' },
      take: 5000,
    });

    return buildCsv(
      ['ID', 'Name', 'Slug', 'Status', 'Members', 'Assessments', 'Created At'],
      orgs.map((o) => [
        o.id,
        o.name,
        o.slug,
        o.status,
        o._count.members,
        o._count.assessments,
        o.createdAt.toISOString(),
      ]),
    );
  }
}

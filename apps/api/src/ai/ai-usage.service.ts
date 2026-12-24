import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AiUsageStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AiUsageService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  getDailyLimit(): number {
    return Number(this.configService.get<string>('AI_ORG_DAILY_LIMIT') ?? 100);
  }

  async enforceQuota(organizationId: string): Promise<void> {
    const limit = this.getDailyLimit();
    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);

    const usedToday = await this.prisma.aiUsageLog.count({
      where: {
        organizationId,
        createdAt: { gte: startOfDay },
        status: AiUsageStatus.SUCCESS,
      },
    });

    if (usedToday >= limit) {
      throw new HttpException(
        `Daily AI request quota (${limit}) exceeded for this organization`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  async recordUsage(entry: {
    organizationId?: string | null;
    userId: string;
    provider: string;
    model: string;
    feature: string;
    promptTokens?: number;
    completionTokens?: number;
    totalTokens?: number;
    estimatedCostUsd?: number;
    status: AiUsageStatus;
    errorMessage?: string;
  }): Promise<void> {
    await this.prisma.aiUsageLog.create({
      data: {
        organizationId: entry.organizationId ?? null,
        userId: entry.userId,
        provider: entry.provider,
        model: entry.model,
        feature: entry.feature,
        promptTokens: entry.promptTokens ?? 0,
        completionTokens: entry.completionTokens ?? 0,
        totalTokens: entry.totalTokens ?? 0,
        estimatedCostUsd: entry.estimatedCostUsd ?? 0,
        status: entry.status,
        errorMessage: entry.errorMessage?.slice(0, 300) ?? null,
      },
    });
  }

  async getOrganizationSummary(organizationId: string) {
    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);

    const [logs, usedToday] = await Promise.all([
      this.prisma.aiUsageLog.findMany({
        where: { organizationId },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
      this.prisma.aiUsageLog.count({
        where: { organizationId, createdAt: { gte: startOfDay }, status: AiUsageStatus.SUCCESS },
      }),
    ]);

    const totalRequests = logs.length;
    const totalTokens = logs.reduce((sum, l) => sum + l.totalTokens, 0);
    const totalEstimatedCostUsd = Number(
      logs.reduce((sum, l) => sum + l.estimatedCostUsd, 0).toFixed(4),
    );

    const byFeature: Record<string, number> = {};
    for (const log of logs) {
      byFeature[log.feature] = (byFeature[log.feature] ?? 0) + 1;
    }

    return {
      dailyLimit: this.getDailyLimit(),
      usedToday,
      totalRequests,
      totalTokens,
      totalEstimatedCostUsd,
      byFeature,
      recentLogs: logs.slice(0, 20).map((l) => ({
        id: l.id,
        provider: l.provider,
        model: l.model,
        feature: l.feature,
        totalTokens: l.totalTokens,
        status: l.status,
        createdAt: l.createdAt.toISOString(),
      })),
    };
  }
}

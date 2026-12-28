import { Injectable } from '@nestjs/common';
import { AttemptStatus, EvaluationStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { buildCsv } from './csv.util';

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async getOrganizationAnalytics(organizationId: string, days = 30) {
    const safeDays = Math.min(365, Math.max(1, days));
    const since = new Date(Date.now() - safeDays * 24 * 60 * 60 * 1000);

    const maxEvalSample = 1000;
    const [
      totalAssessments,
      totalInvited,
      totalAttempts,
      completedAttempts,
      evaluations,
      aiRequests,
    ] = await Promise.all([
      this.prisma.assessment.count({ where: { organizationId } }),
      this.prisma.assessmentInvitation.count({
        where: { assessment: { organizationId }, invitedAt: { gte: since } },
      }),
      this.prisma.assessmentAttempt.count({
        where: { assessment: { organizationId }, startedAt: { gte: since } },
      }),
      this.prisma.assessmentAttempt.count({
        where: {
          assessment: { organizationId },
          startedAt: { gte: since },
          status: { in: [AttemptStatus.SUBMITTED, AttemptStatus.EVALUATING, AttemptStatus.EVALUATED] },
        },
      }),
      this.prisma.evaluation.findMany({
        where: {
          attempt: { assessment: { organizationId } },
          createdAt: { gte: since },
        },
        select: {
          status: true,
          percentage: true,
          passed: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
        take: maxEvalSample,
      }),
      this.prisma.aiUsageLog.count({
        where: { organizationId, createdAt: { gte: since } },
      }),
    ]);

    const completedEvals = evaluations.filter((e) => e.status === EvaluationStatus.COMPLETED);
    const averageScore =
      completedEvals.length > 0
        ? Number(
            (completedEvals.reduce((s, e) => s + e.percentage, 0) / completedEvals.length).toFixed(
              2,
            ),
          )
        : 0;

    const passedCount = completedEvals.filter((e) => e.passed === true).length;
    const failedCount = completedEvals.filter((e) => e.passed === false).length;
    const pendingReviewCount = evaluations.filter(
      (e) =>
        e.status === EvaluationStatus.NEEDS_REVIEW ||
        e.status === EvaluationStatus.BLOCKED ||
        e.status === EvaluationStatus.PENDING,
    ).length;

    const buckets = [
      { range: '0-20%', count: 0 },
      { range: '21-40%', count: 0 },
      { range: '41-60%', count: 0 },
      { range: '61-80%', count: 0 },
      { range: '81-100%', count: 0 },
    ];
    for (const ev of completedEvals) {
      const idx = Math.min(4, Math.max(0, Math.floor((ev.percentage - 0.01) / 20)));
      buckets[ev.percentage <= 0 ? 0 : idx].count += 1;
    }

    const completionRate =
      totalAttempts > 0 ? Number(((completedAttempts / totalAttempts) * 100).toFixed(2)) : 0;

    return {
      periodDays: safeDays,
      totalAssessments,
      totalInvited,
      totalAttempts,
      completedAttempts,
      completionRate,
      averageScore,
      passFail: [
        { name: 'Passed', value: passedCount },
        { name: 'Failed', value: failedCount },
        { name: 'Pending Review', value: pendingReviewCount },
      ],
      scoreDistribution: buckets,
      aiRequests,
      sampleLimited: evaluations.length >= maxEvalSample,
    };
  }

  async exportOrganizationEvaluationsCsv(organizationId: string): Promise<string> {
    const result = await this.exportOrganizationEvaluationsCsvWithMeta(organizationId);
    return result.csv;
  }

  async exportOrganizationEvaluationsCsvWithMeta(
    organizationId: string,
  ): Promise<{ csv: string; rowCount: number; truncated: boolean }> {
    const maxRows = 5000;
    const evaluations = await this.prisma.evaluation.findMany({
      where: { attempt: { assessment: { organizationId } } },
      include: {
        attempt: {
          include: {
            assessment: { select: { title: true } },
            candidate: { select: { firstName: true, lastName: true, email: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: maxRows + 1,
    });

    const truncated = evaluations.length > maxRows;
    const page = truncated ? evaluations.slice(0, maxRows) : evaluations;

    const headers = [
      'Evaluation ID',
      'Assessment',
      'Candidate Name',
      'Candidate Email',
      'Status',
      'Obtained Marks',
      'Total Marks',
      'Percentage',
      'Passed',
      'Created At',
    ];

    const rows = page.map((e) => [
      e.id,
      e.attempt.assessment.title,
      `${e.attempt.candidate.firstName} ${e.attempt.candidate.lastName}`.trim(),
      e.attempt.candidate.email,
      e.status,
      e.obtainedMarks,
      e.totalMarks,
      e.percentage,
      e.passed === null ? 'PENDING' : e.passed ? 'PASS' : 'FAIL',
      e.createdAt.toISOString(),
    ]);

    return {
      csv: buildCsv(headers, rows),
      rowCount: page.length,
      truncated,
    };
  }

  async getCandidateAnalytics(userId: string) {
    const evaluations = await this.prisma.evaluation.findMany({
      where: {
        attempt: { candidateId: userId },
      },
      include: {
        attempt: {
          include: {
            assessment: { select: { id: true, title: true } },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
      take: 200,
    });

    const completed = evaluations.filter((e) => e.completedAt !== null);
    const totalCompleted = completed.length;
    const averageScore =
      totalCompleted > 0
        ? Number((completed.reduce((s, e) => s + e.percentage, 0) / totalCompleted).toFixed(2))
        : 0;
    const bestScore =
      totalCompleted > 0
        ? Number(Math.max(...completed.map((e) => e.percentage)).toFixed(2))
        : 0;
    const passedCount = completed.filter((e) => e.passed === true).length;

    const trend = completed.map((e) => ({
      assessment: e.attempt.assessment.title,
      percentage: e.percentage,
      date: e.createdAt.toISOString().slice(0, 10),
    }));

    return {
      totalCompleted,
      averageScore,
      bestScore,
      passedCount,
      trend,
    };
  }
}

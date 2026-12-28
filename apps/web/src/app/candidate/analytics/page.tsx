'use client';

import dynamic from 'next/dynamic';
import { useQuery } from '@tanstack/react-query';
import { Award, CheckCircle2, TrendingUp, Trophy } from 'lucide-react';
import { CandidateShell } from '@/components/shared/candidate-shell';
import { KpiCard } from '@/components/ui/card';
import { EmptyState, LoadingSkeleton } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { getCandidateAnalytics } from '@/services/analytics';

const CandidateScoreTrendChart = dynamic(
  () =>
    import('@/components/analytics/candidate-analytics-chart').then(
      (mod) => mod.CandidateScoreTrendChart,
    ),
  { ssr: false, loading: () => <LoadingSkeleton className="mt-4 h-72" /> },
);

export default function CandidateAnalyticsPage() {
  const query = useQuery({
    queryKey: ['candidate-analytics'],
    queryFn: getCandidateAnalytics,
  });

  return (
    <CandidateShell>
      <PageHeader
        eyebrow="Personal Insights"
        title="Your Performance Analytics"
        description="Track your scores, milestones, and improvement across evaluated assessments."
      />

      {query.isLoading && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <LoadingSkeleton key={i} className="h-28" />
            ))}
          </div>
          <LoadingSkeleton className="h-80" />
        </div>
      )}

      {query.data && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              label="Completed"
              value={query.data.totalCompleted}
              icon={CheckCircle2}
              accent="violet"
            />
            <KpiCard
              label="Average Score"
              value={`${query.data.averageScore}%`}
              icon={TrendingUp}
              accent="cyan"
            />
            <KpiCard
              label="Best Score"
              value={`${query.data.bestScore}%`}
              icon={Trophy}
              accent="emerald"
            />
            <KpiCard
              label="Passed"
              value={query.data.passedCount}
              icon={Award}
              accent="amber"
            />
          </div>

          <div className="sf-card p-6">
            <h2 className="text-sm font-semibold text-sf-text">Score Trend</h2>
            {query.data.trend.length === 0 ? (
              <div className="py-8">
                <EmptyState
                  icon={TrendingUp}
                  title="No trend data yet"
                  description="Complete an evaluated assessment to see your score trend over time."
                />
              </div>
            ) : (
              <CandidateScoreTrendChart data={query.data.trend} />
            )}
          </div>
        </div>
      )}
    </CandidateShell>
  );
}

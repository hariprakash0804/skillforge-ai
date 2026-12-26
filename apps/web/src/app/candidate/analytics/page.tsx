'use client';

import { useQuery } from '@tanstack/react-query';
import { Award, CheckCircle2, TrendingUp, Trophy } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CandidateShell } from '@/components/shared/candidate-shell';
import { KpiCard } from '@/components/ui/card';
import { EmptyState, LoadingSkeleton } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { getCandidateAnalytics } from '@/services/analytics';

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
              <div className="mt-4 h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={query.data.trend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" />
                    <XAxis dataKey="date" fontSize={12} stroke="#94A3B8" />
                    <YAxis domain={[0, 100]} fontSize={12} stroke="#94A3B8" />
                    <Tooltip />
                    <Line
                      type="monotone"
                      dataKey="percentage"
                      stroke="#7C5CFF"
                      strokeWidth={2.5}
                      dot={{ fill: '#38BDF8', r: 4, strokeWidth: 0 }}
                      activeDot={{ fill: '#7C5CFF', r: 6 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>
      )}
    </CandidateShell>
  );
}

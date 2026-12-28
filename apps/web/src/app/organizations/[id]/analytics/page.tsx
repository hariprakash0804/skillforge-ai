'use client';

import dynamic from 'next/dynamic';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Award, BarChart3, CheckCircle2, ClipboardList, Download, Users } from 'lucide-react';
import { useState } from 'react';
import { OrgShell } from '@/components/shared/org-shell';
import { Button } from '@/components/ui/button';
import { KpiCard } from '@/components/ui/card';
import { EmptyState, LoadingSkeleton } from '@/components/ui/empty-state';
import { Select } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { downloadAuthenticatedCsv, getOrgAnalytics } from '@/services/analytics';

const OrgScoreDistributionChart = dynamic(
  () =>
    import('@/components/analytics/org-analytics-charts').then(
      (mod) => mod.OrgScoreDistributionChart,
    ),
  { ssr: false, loading: () => <LoadingSkeleton className="mt-4 h-64" /> },
);

const OrgPassFailChart = dynamic(
  () =>
    import('@/components/analytics/org-analytics-charts').then((mod) => mod.OrgPassFailChart),
  { ssr: false, loading: () => <LoadingSkeleton className="mt-4 h-64" /> },
);

export default function OrgAnalyticsPage() {
  const { id } = useParams<{ id: string }>();
  const [days, setDays] = useState(30);
  const query = useQuery({
    queryKey: ['org-analytics', id, days],
    queryFn: () => getOrgAnalytics(id, days),
  });

  return (
    <OrgShell organizationId={id}>
      <PageHeader
        eyebrow="Analytics & Reporting"
        title="Organization Analytics"
        description="Live assessment, evaluation, and completion metrics from PostgreSQL."
        actions={
          <>
            <Select
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="h-9 w-36 py-1.5 text-xs"
            >
              <option value={7}>Last 7 days</option>
              <option value={30}>Last 30 days</option>
              <option value={90}>Last 90 days</option>
            </Select>
            <Button
              size="sm"
              onClick={() =>
                void downloadAuthenticatedCsv(
                  `/organizations/${id}/analytics/export/evaluations.csv`,
                  'evaluations-report.csv',
                )
              }
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </Button>
          </>
        }
      />

      {query.isLoading && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <LoadingSkeleton key={i} className="h-28" />
            ))}
          </div>
          <div className="grid gap-6 lg:grid-cols-2">
            <LoadingSkeleton className="h-80" />
            <LoadingSkeleton className="h-80" />
          </div>
        </div>
      )}

      {query.data && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              label="Assessments"
              value={query.data.totalAssessments}
              icon={ClipboardList}
              accent="violet"
            />
            <KpiCard
              label="Candidates Invited"
              value={query.data.totalInvited}
              icon={Users}
              accent="cyan"
            />
            <KpiCard
              label="Completion Rate"
              value={`${query.data.completionRate}%`}
              icon={CheckCircle2}
              accent="emerald"
            />
            <KpiCard
              label="Average Score"
              value={`${query.data.averageScore}%`}
              icon={Award}
              accent="amber"
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="sf-card p-6">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-sf-text">Score Distribution</h2>
                <BarChart3 className="h-4 w-4 text-[#A78BFA]" />
              </div>
              {query.data.scoreDistribution.length === 0 ? (
                <div className="py-8">
                  <EmptyState
                    title="No score data yet"
                    description="Completed evaluations will populate the score distribution."
                  />
                </div>
              ) : (
                <OrgScoreDistributionChart data={query.data.scoreDistribution} />
              )}
            </div>

            <div className="sf-card p-6">
              <h2 className="text-sm font-semibold text-sf-text">Evaluation Breakdown</h2>
              {query.data.passFail.length === 0 ? (
                <div className="py-8">
                  <EmptyState
                    title="No evaluation results yet"
                    description="Pass/fail ratios appear once evaluations finish processing."
                  />
                </div>
              ) : (
                <OrgPassFailChart data={query.data.passFail} />
              )}
            </div>
          </div>
        </div>
      )}
    </OrgShell>
  );
}

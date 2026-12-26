'use client';

import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Award, BarChart3, CheckCircle2, ClipboardList, Download, Users } from 'lucide-react';
import { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { OrgShell } from '@/components/shared/org-shell';
import { Button } from '@/components/ui/button';
import { KpiCard } from '@/components/ui/card';
import { EmptyState, LoadingSkeleton } from '@/components/ui/empty-state';
import { Select } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { downloadAuthenticatedCsv, getOrgAnalytics } from '@/services/analytics';

const PIE_COLORS = ['#22C55E', '#EF4444', '#F59E0B'];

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
                <div className="mt-4 h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={query.data.scoreDistribution}>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" />
                      <XAxis dataKey="range" fontSize={12} stroke="#94A3B8" />
                      <YAxis allowDecimals={false} fontSize={12} stroke="#94A3B8" />
                      <Tooltip />
                      <Bar dataKey="count" fill="#7C5CFF" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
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
                <div className="mt-4 h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={query.data.passFail}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={48}
                        outerRadius={82}
                        paddingAngle={3}
                      >
                        {query.data.passFail.map((_, idx) => (
                          <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Legend />
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </OrgShell>
  );
}

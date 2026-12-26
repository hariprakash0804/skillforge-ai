'use client';

import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  Building2,
  ClipboardCheck,
  ClipboardList,
  Database,
  Download,
  Server,
  Sparkles,
  UserCheck,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { AdminShell } from '@/components/shared/admin-shell';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { KpiCard } from '@/components/ui/card';
import { LoadingSkeleton } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import {
  downloadAuthenticatedCsv,
  getAdminMonitoring,
  getAdminOverview,
} from '@/services/analytics';

export default function AdminDashboardPage() {
  const overview = useQuery({ queryKey: ['admin-overview'], queryFn: getAdminOverview });
  const monitoring = useQuery({ queryKey: ['admin-monitoring'], queryFn: getAdminMonitoring });

  return (
    <AdminShell>
      <PageHeader
        eyebrow="Platform Governance"
        title="Platform Overview"
        description="Real-time metrics across organizations, users, assessments, evaluation queues, and AI usage."
        actions={
          <>
            <Link href="/admin/organizations">
              <Button variant="secondary" size="sm">
                <Building2 className="h-3.5 w-3.5" />
                Organizations
              </Button>
            </Link>
            <Link href="/admin/users">
              <Button variant="secondary" size="sm">
                <Users className="h-3.5 w-3.5" />
                Users
              </Button>
            </Link>
            <Button
              size="sm"
              onClick={() =>
                void downloadAuthenticatedCsv(
                  '/admin/export/organizations.csv',
                  'organizations-report.csv',
                )
              }
            >
              <Download className="h-3.5 w-3.5" />
              Export Orgs CSV
            </Button>
          </>
        }
      />

      {overview.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <LoadingSkeleton key={i} className="h-28" />
          ))}
        </div>
      ) : (
        overview.data && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <KpiCard
              label="Total Users"
              value={overview.data.totalUsers}
              icon={Users}
              accent="violet"
            />
            <KpiCard
              label="Active Organizations"
              value={overview.data.activeOrganizations}
              icon={Building2}
              accent="cyan"
            />
            <KpiCard
              label="Total Assessments"
              value={overview.data.totalAssessments}
              icon={ClipboardList}
              accent="violet"
            />
            <KpiCard
              label="Completed Evaluations"
              value={overview.data.completedEvaluations}
              icon={ClipboardCheck}
              accent="emerald"
            />
            <KpiCard
              label="Candidates"
              value={overview.data.totalCandidates}
              icon={UserCheck}
              accent="cyan"
            />
            <KpiCard
              label="Recruiters"
              value={overview.data.totalRecruiters}
              icon={Users}
              accent="violet"
            />
            <KpiCard
              label="Failed / DLQ Jobs"
              value={overview.data.failedJobs}
              icon={AlertTriangle}
              accent={overview.data.failedJobs > 0 ? 'rose' : 'emerald'}
            />
            <KpiCard
              label="AI Requests"
              value={overview.data.aiUsageCount}
              icon={Sparkles}
              accent="amber"
            />
          </div>
        )
      )}

      {monitoring.data && (
        <div className="sf-card mt-6 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sf-border pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#38BDF8]/30 bg-[#38BDF8]/15 text-[#38BDF8]">
                <Server className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-sf-text">System &amp; Queue Monitoring</h2>
                <p className="text-xs text-sf-muted">Live infrastructure and evaluation worker health</p>
              </div>
            </div>
            <StatusBadge status={monitoring.data.database === 'connected' ? 'ACTIVE' : 'PENDING'} />
          </div>

          <div className="mt-5 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            <div className="flex items-center justify-between rounded-xl border border-sf-border bg-sf-bg/60 p-4">
              <span className="inline-flex items-center gap-2 text-sm text-sf-muted">
                <Database className="h-4 w-4 text-[#38BDF8]" />
                Database
              </span>
              <span className="font-mono text-xs font-semibold capitalize text-sf-text">
                {monitoring.data.database}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-sf-border bg-sf-bg/60 p-4">
              <span className="inline-flex items-center gap-2 text-sm text-sf-muted">
                <Sparkles className="h-4 w-4 text-[#A78BFA]" />
                AI Provider
              </span>
              <Badge variant="accent">{monitoring.data.aiProvider}</Badge>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-sf-border bg-sf-bg/60 p-4">
              <span className="inline-flex items-center gap-2 text-sm text-sf-muted">
                <Activity className="h-4 w-4 text-amber-400" />
                Judge0 Sandbox
              </span>
              <Badge variant={monitoring.data.judge0Configured ? 'success' : 'warning'}>
                {monitoring.data.judge0Configured ? 'Configured' : 'BLOCKED'}
              </Badge>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-sf-border bg-sf-bg/60 p-4">
              <span className="text-sm text-sf-muted">Queued Jobs</span>
              <span className="font-mono text-base font-bold text-sf-text">
                {monitoring.data.queue.queued}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-sf-border bg-sf-bg/60 p-4">
              <span className="text-sm text-sf-muted">Active Leases</span>
              <span className="font-mono text-base font-bold text-[#38BDF8]">
                {monitoring.data.queue.activeLeases}
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-sf-border bg-sf-bg/60 p-4">
              <span className="text-sm text-sf-muted">Dead-Letter Jobs</span>
              <span
                className={`font-mono text-base font-bold ${
                  monitoring.data.queue.deadLetter > 0 ? 'text-red-400' : 'text-emerald-400'
                }`}
              >
                {monitoring.data.queue.deadLetter}
              </span>
            </div>
          </div>
        </div>
      )}
    </AdminShell>
  );
}

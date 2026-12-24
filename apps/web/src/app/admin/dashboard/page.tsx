'use client';

import { useQuery } from '@tanstack/react-query';
import { UserRole } from '@skillforge/shared-types';
import { Download, Loader2, Shield } from 'lucide-react';
import Link from 'next/link';
import { AuthHeaderActions } from '@/components/shared/auth-header-actions';
import { ProtectedRoute } from '@/components/shared/protected-route';
import {
  downloadAuthenticatedCsv,
  getAdminMonitoring,
  getAdminOverview,
} from '@/services/analytics';

export default function AdminDashboardPage() {
  const overview = useQuery({ queryKey: ['admin-overview'], queryFn: getAdminOverview });
  const monitoring = useQuery({ queryKey: ['admin-monitoring'], queryFn: getAdminMonitoring });

  return (
    <ProtectedRoute allowedRoles={[UserRole.SUPER_ADMIN]}>
      <div className="min-h-screen bg-slate-50">
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4">
            <div className="flex items-center gap-2.5">
              <Shield className="h-5 w-5 text-brand-600" />
              <span className="text-base font-semibold text-navy-900">
                SkillForge Super Admin
              </span>
            </div>
            <AuthHeaderActions />
          </div>
        </header>

        <main className="mx-auto max-w-7xl space-y-6 px-6 py-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="text-2xl font-bold text-navy-900">Platform Overview</h1>
            <div className="flex gap-2">
              <Link
                href="/admin/organizations"
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700"
              >
                Organizations
              </Link>
              <Link
                href="/admin/users"
                className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700"
              >
                Users
              </Link>
              <button
                type="button"
                onClick={() =>
                  void downloadAuthenticatedCsv(
                    '/admin/export/organizations.csv',
                    'organizations-report.csv',
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3.5 py-2 text-xs font-semibold text-white"
              >
                <Download className="h-3.5 w-3.5" />
                Export Orgs CSV
              </button>
            </div>
          </div>

          {overview.isLoading ? (
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading platform metrics...
            </div>
          ) : (
            overview.data && (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  ['Total Users', overview.data.totalUsers],
                  ['Active Organizations', overview.data.activeOrganizations],
                  ['Total Assessments', overview.data.totalAssessments],
                  ['Completed Evaluations', overview.data.completedEvaluations],
                  ['Candidates', overview.data.totalCandidates],
                  ['Recruiters', overview.data.totalRecruiters],
                  ['Failed / DLQ Jobs', overview.data.failedJobs],
                  ['AI Requests', overview.data.aiUsageCount],
                ].map(([label, val]) => (
                  <div
                    key={String(label)}
                    className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
                  >
                    <p className="text-xs text-slate-500">{label}</p>
                    <p className="mt-1 text-3xl font-bold text-navy-900">{val}</p>
                  </div>
                ))}
              </div>
            )
          )}

          {monitoring.data && (
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-semibold text-navy-900">System & Queue Monitoring</h2>
              <div className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
                <div className="rounded-lg bg-slate-50 p-3">
                  Database: <strong className="capitalize">{monitoring.data.database}</strong>
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  AI Provider: <strong>{monitoring.data.aiProvider}</strong>
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  Judge0 Configured:{' '}
                  <strong>{monitoring.data.judge0Configured ? 'Yes' : 'No (BLOCKED)'}</strong>
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  Queued Jobs: <strong>{monitoring.data.queue.queued}</strong>
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  Active Leases: <strong>{monitoring.data.queue.activeLeases}</strong>
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  Dead-Letter Jobs: <strong>{monitoring.data.queue.deadLetter}</strong>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </ProtectedRoute>
  );
}

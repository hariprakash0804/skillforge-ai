'use client';

import { useParams } from 'next/navigation';

import { useQuery } from '@tanstack/react-query';
import { EvaluationStatus } from '@skillforge/shared-types';
import { Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { OrgShell } from '@/components/shared/org-shell';
import { listOrgEvaluations } from '@/services/evaluations';

export default function OrgEvaluationsPage() {
  const { id } = useParams<{ id: string }>();
  const [status, setStatus] = useState<string>('');

  const query = useQuery({
    queryKey: ['org-evaluations', id, status],
    queryFn: () => listOrgEvaluations(id, (status as EvaluationStatus) || undefined),
  });

  const items = query.data?.items ?? [];
  const pendingCount = items.filter(
    (e) =>
      e.status === EvaluationStatus.PENDING ||
      e.status === EvaluationStatus.NEEDS_REVIEW ||
      e.status === EvaluationStatus.BLOCKED,
  ).length;
  const completedCount = items.filter((e) => e.status === EvaluationStatus.COMPLETED).length;
  const failedCount = items.filter((e) => e.status === EvaluationStatus.FAILED).length;

  return (
    <OrgShell organizationId={id}>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-navy-900">Evaluations</h1>
            <p className="mt-1 text-sm text-slate-600">
              Monitor automated grading, AI-assisted reviews, and manual overrides.
            </p>
          </div>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All statuses</option>
            {Object.values(EvaluationStatus).map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium text-slate-500">Needs Attention / Pending</p>
            <p className="mt-1 text-3xl font-bold text-amber-600">{pendingCount}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium text-slate-500">Completed</p>
            <p className="mt-1 text-3xl font-bold text-emerald-600">{completedCount}</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <p className="text-xs font-medium text-slate-500">Failed</p>
            <p className="mt-1 text-3xl font-bold text-red-600">{failedCount}</p>
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          {query.isLoading ? (
            <div className="flex items-center gap-2 p-6 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading evaluations...
            </div>
          ) : items.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">
              No evaluations recorded yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Candidate</th>
                    <th className="px-5 py-3">Assessment</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Score</th>
                    <th className="px-5 py-3 text-right">Review</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((ev) => (
                    <tr key={ev.id}>
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-navy-900">
                          {ev.candidateName || ev.candidateEmail}
                        </p>
                        <p className="text-xs text-slate-500">{ev.candidateEmail}</p>
                      </td>
                      <td className="px-5 py-3.5 text-slate-700">{ev.assessmentTitle}</td>
                      <td className="px-5 py-3.5">
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                          {ev.status}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-slate-700">
                        {ev.obtainedMarks} / {ev.totalMarks} ({ev.percentage}%)
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Link
                          href={`/organizations/${id}/evaluations/${ev.id}`}
                          className="text-xs font-semibold text-brand-600 hover:underline"
                        >
                          Open
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </OrgShell>
  );
}

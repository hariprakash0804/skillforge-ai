'use client';

import { useParams } from 'next/navigation';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AssessmentStatus } from '@skillforge/shared-types';
import { Copy, Eye, Loader2, Plus, Search } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { OrgShell } from '@/components/shared/org-shell';
import { duplicateAssessment, listAssessments } from '@/services/assessments';

export default function AssessmentsListPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<string>('');

  const query = useQuery({
    queryKey: ['assessments', id, search, status],
    queryFn: () =>
      listAssessments(id, {
        search: search || undefined,
        status: (status as AssessmentStatus) || undefined,
      }),
  });

  const duplicateMutation = useMutation({
    mutationFn: (assessmentId: string) => duplicateAssessment(id, assessmentId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['assessments', id] });
    },
  });

  return (
    <OrgShell organizationId={id}>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-navy-900">Assessments</h1>
            <p className="mt-1 text-sm text-slate-600">
              Build, preview, publish, and manage technical assessments.
            </p>
          </div>
          <Link
            href={`/organizations/${id}/assessments/new`}
            className="inline-flex items-center gap-2 rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800"
          >
            <Plus className="h-4 w-4" />
            New assessment
          </Link>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search assessments..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm"
            />
          </div>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All statuses</option>
            {Object.values(AssessmentStatus).map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          {query.isLoading ? (
            <div className="flex items-center gap-2 p-6 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading assessments...
            </div>
          ) : (query.data?.items ?? []).length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">
              No assessments yet. Create your first assessment to get started.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Assessment</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Questions</th>
                    <th className="px-5 py-3">Duration</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(query.data?.items ?? []).map((a) => (
                    <tr key={a.id}>
                      <td className="px-5 py-3.5">
                        <Link
                          href={`/organizations/${id}/assessments/${a.id}`}
                          className="font-medium text-navy-900 hover:text-brand-700"
                        >
                          {a.title}
                        </Link>
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            a.status === AssessmentStatus.PUBLISHED
                              ? 'bg-emerald-50 text-emerald-700'
                              : a.status === AssessmentStatus.DRAFT
                                ? 'bg-brand-50 text-brand-700'
                                : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {a.status}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">{a.questionCount ?? 0}</td>
                      <td className="px-5 py-3.5 text-slate-600">{a.durationMinutes} min</td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Link
                            href={`/organizations/${id}/assessments/${a.id}/preview`}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                            aria-label={`Preview ${a.title}`}
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => duplicateMutation.mutate(a.id)}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                            aria-label={`Duplicate ${a.title}`}
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                        </div>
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

'use client';

import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import Link from 'next/link';
import { CandidateShell } from '@/components/shared/candidate-shell';
import { listCandidateResults } from '@/services/evaluations';

export default function CandidateResultsPage() {
  const query = useQuery({
    queryKey: ['candidate-results'],
    queryFn: listCandidateResults,
  });

  return (
    <CandidateShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Results</h1>
          <p className="mt-1 text-sm text-slate-600">
            View evaluation scores and permitted feedback for completed assessments.
          </p>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          {query.isLoading ? (
            <div className="flex items-center gap-2 p-6 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading results...
            </div>
          ) : (query.data ?? []).length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">
              No evaluation results are available yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Assessment</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Score</th>
                    <th className="px-5 py-3">Percentage</th>
                    <th className="px-5 py-3 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(query.data ?? []).map((ev) => (
                    <tr key={ev.id}>
                      <td className="px-5 py-3.5 font-medium text-navy-900">
                        {ev.assessmentTitle ?? 'Assessment'}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                          {ev.status}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-slate-700">
                        {ev.obtainedMarks} / {ev.totalMarks}
                      </td>
                      <td className="px-5 py-3.5 text-slate-700">{ev.percentage}%</td>
                      <td className="px-5 py-3.5 text-right">
                        <Link
                          href={`/candidate/results/${ev.id}`}
                          className="text-xs font-semibold text-brand-600 hover:underline"
                        >
                          View report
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
    </CandidateShell>
  );
}

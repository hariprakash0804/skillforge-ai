'use client';

import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { CandidateShell } from '@/components/shared/candidate-shell';
import { getCandidateAssessmentsAndAttempts } from '@/services/candidate';

export default function CandidateHistoryPage() {
  const query = useQuery({
    queryKey: ['candidate-overview'],
    queryFn: getCandidateAssessmentsAndAttempts,
  });

  const attempts = query.data?.attempts ?? [];

  return (
    <CandidateShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Assessment History</h1>
          <p className="mt-1 text-sm text-slate-600">
            Review your past assessment attempts and permitted results.
          </p>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          {query.isLoading ? (
            <div className="flex items-center gap-2 p-6 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading history...
            </div>
          ) : attempts.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">
              You have not attempted any assessments yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Assessment</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Started</th>
                    <th className="px-5 py-3">Submitted</th>
                    <th className="px-5 py-3">Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {attempts.map((a) => (
                    <tr key={a.id}>
                      <td className="px-5 py-3.5 font-medium text-navy-900">
                        {a.assessmentTitle ?? a.assessmentId}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                          {a.status}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500">
                        {new Date(a.startedAt).toLocaleString()}
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500">
                        {a.submittedAt ? new Date(a.submittedAt).toLocaleString() : '—'}
                      </td>
                      <td className="px-5 py-3.5 text-slate-700">
                        {a.score !== null ? `${a.score} / ${a.totalMarks}` : 'Pending'}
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

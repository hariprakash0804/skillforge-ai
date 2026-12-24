'use client';

import { useQuery } from '@tanstack/react-query';
import { Loader2, MessageSquare, Plus } from 'lucide-react';
import Link from 'next/link';
import { CandidateShell } from '@/components/shared/candidate-shell';
import { listInterviews } from '@/services/ai';

export default function InterviewsListPage() {
  const query = useQuery({ queryKey: ['interviews'], queryFn: listInterviews });

  return (
    <CandidateShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-navy-900">AI Practice Interviews</h1>
            <p className="mt-1 text-sm text-slate-600">
              Practice sessions only — not used as autonomous hiring decisions.
            </p>
          </div>
          <Link
            href="/interviews/new"
            className="inline-flex items-center gap-2 rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800"
          >
            <Plus className="h-4 w-4" />
            New practice interview
          </Link>
        </div>

        {query.isLoading ? (
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading interviews...
          </div>
        ) : (query.data ?? []).length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            No practice interviews yet. Start one to get follow-up questions and feedback.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {(query.data ?? []).map((s) => (
              <Link
                key={s.id}
                href={s.status === 'COMPLETED' ? `/interviews/${s.id}/feedback` : `/interviews/${s.id}`}
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm hover:border-brand-600/40"
              >
                <div className="flex items-center justify-between">
                  <span className="rounded bg-purple-50 px-2 py-0.5 text-[10px] font-semibold uppercase text-purple-700">
                    Practice
                  </span>
                  <span className="text-xs font-medium text-slate-500">{s.status}</span>
                </div>
                <h2 className="mt-3 flex items-center gap-2 text-base font-semibold text-navy-900">
                  <MessageSquare className="h-4 w-4 text-brand-600" />
                  {s.title}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  {s.topic} · {s.difficulty}
                </p>
              </Link>
            ))}
          </div>
        )}
      </div>
    </CandidateShell>
  );
}

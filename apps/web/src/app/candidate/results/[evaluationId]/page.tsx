'use client';

import { useParams } from 'next/navigation';

import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Loader2, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { CandidateShell } from '@/components/shared/candidate-shell';
import { getEvaluationById } from '@/services/evaluations';

export default function CandidateResultDetailPage() {
  const { evaluationId } = useParams<{ evaluationId: string }>();
  const query = useQuery({
    queryKey: ['evaluation', evaluationId],
    queryFn: () => getEvaluationById(evaluationId),
  });

  return (
    <CandidateShell>
      <div className="space-y-6">
        <Link
          href="/candidate/results"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-navy-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Results
        </Link>

        {query.isLoading && (
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading evaluation report...
          </div>
        )}

        {query.data && (
          <>
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700">
                {query.data.status}
              </span>
              <h1 className="mt-2 text-2xl font-bold text-navy-900">
                {query.data.assessmentTitle ?? 'Assessment Result'}
              </h1>

              <div className="mt-5 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-3">
                <div>
                  <p className="text-xs text-slate-500">Score</p>
                  <p className="text-2xl font-bold text-navy-900">
                    {query.data.obtainedMarks} / {query.data.totalMarks}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Percentage</p>
                  <p className="text-2xl font-bold text-navy-900">{query.data.percentage}%</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Outcome</p>
                  <p className="text-2xl font-bold text-navy-900">
                    {query.data.passed === null
                      ? 'Pending review'
                      : query.data.passed
                        ? 'Passed'
                        : 'Did not pass'}
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="text-base font-semibold text-navy-900">Question Feedback</h2>
              {(query.data.questions ?? []).map((q, idx) => (
                <article
                  key={q.id}
                  className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-navy-900">
                        Question {idx + 1}
                      </span>
                      {q.isAiGenerated && (
                        <span className="inline-flex items-center gap-1 rounded bg-purple-50 px-2 py-0.5 text-[10px] font-semibold uppercase text-purple-700">
                          <Sparkles className="h-3 w-3" /> AI-assisted
                        </span>
                      )}
                      {q.needsHumanReview && (
                        <span className="rounded bg-amber-50 px-2 py-0.5 text-[10px] font-semibold uppercase text-amber-700">
                          Needs review
                        </span>
                      )}
                    </div>
                    <span className="text-sm font-semibold text-navy-900">
                      {q.obtainedMarks} / {q.maximumMarks} marks
                    </span>
                  </div>
                  {q.feedback && <p className="mt-2 text-sm text-slate-600">{q.feedback}</p>}
                </article>
              ))}
            </div>
          </>
        )}
      </div>
    </CandidateShell>
  );
}

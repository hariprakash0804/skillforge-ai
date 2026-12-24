'use client';

import { useParams } from 'next/navigation';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertCircle, ArrowLeft, CheckCircle2, Loader2, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { OrgShell } from '@/components/shared/org-shell';
import { ApiError } from '@/lib/api-client';
import {
  getOrgEvaluation,
  markEvaluationReviewed,
  overrideQuestionScore,
} from '@/services/evaluations';

export default function OrgEvaluationDetailPage() {
  const { id, evaluationId } = useParams<{ id: string; evaluationId: string }>();
  const queryClient = useQueryClient();
  const [notes, setNotes] = useState('');
  const [overrideValues, setOverrideValues] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null,
  );

  const query = useQuery({
    queryKey: ['org-evaluation', id, evaluationId],
    queryFn: () => getOrgEvaluation(id, evaluationId),
  });

  const overrideMutation = useMutation({
    mutationFn: (vars: { qEvalId: string; obtainedMarks: number }) =>
      overrideQuestionScore(id, evaluationId, vars.qEvalId, {
        obtainedMarks: vars.obtainedMarks,
      }),
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Score override saved and audited.' });
      void queryClient.invalidateQueries({ queryKey: ['org-evaluation', id, evaluationId] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Failed to override score.',
      });
    },
  });

  const reviewMutation = useMutation({
    mutationFn: () => markEvaluationReviewed(id, evaluationId, notes),
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Evaluation marked as reviewed.' });
      void queryClient.invalidateQueries({ queryKey: ['org-evaluation', id, evaluationId] });
    },
  });

  return (
    <OrgShell organizationId={id}>
      <div className="space-y-6">
        <Link
          href={`/organizations/${id}/evaluations`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-navy-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Evaluations
        </Link>

        {feedback && (
          <div
            role="status"
            className={`flex items-start gap-2 rounded-lg border px-4 py-3 text-sm ${
              feedback.type === 'error'
                ? 'border-red-200 bg-red-50 text-red-700'
                : 'border-emerald-200 bg-emerald-50 text-emerald-700'
            }`}
          >
            {feedback.type === 'error' ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {query.isLoading && (
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading evaluation...
          </div>
        )}

        {query.data && (
          <>
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700">
                {query.data.status}
              </span>
              <h1 className="mt-2 text-2xl font-bold text-navy-900">
                {query.data.candidateName || query.data.candidateEmail}
              </h1>
              <p className="text-sm text-slate-500">{query.data.assessmentTitle}</p>

              <div className="mt-5 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-3">
                <div>
                  <p className="text-xs text-slate-500">Obtained Marks</p>
                  <p className="text-2xl font-bold text-navy-900">
                    {query.data.obtainedMarks} / {query.data.totalMarks}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Percentage</p>
                  <p className="text-2xl font-bold text-navy-900">{query.data.percentage}%</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Status</p>
                  <p className="text-2xl font-bold text-navy-900">
                    {query.data.passed === null
                      ? 'Pending'
                      : query.data.passed
                        ? 'Passed'
                        : 'Failed'}
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              {(query.data.questions ?? []).map((q, idx) => (
                <div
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
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                        {q.status}
                      </span>
                    </div>
                    <span className="text-xs font-medium text-slate-500">
                      Max: {q.maximumMarks} marks
                    </span>
                  </div>

                  {q.feedback && <p className="mt-2 text-sm text-slate-600">{q.feedback}</p>}

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      max={q.maximumMarks}
                      step={0.25}
                      value={overrideValues[q.id] ?? String(q.obtainedMarks)}
                      onChange={(e) =>
                        setOverrideValues((prev) => ({ ...prev, [q.id]: e.target.value }))
                      }
                      className="w-24 rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        overrideMutation.mutate({
                          qEvalId: q.id,
                          obtainedMarks: Number(overrideValues[q.id] ?? q.obtainedMarks),
                        })
                      }
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Save score override
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-semibold text-navy-900">Complete Manual Review</h2>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Add reviewer notes..."
                className="mt-3 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
              />
              <button
                type="button"
                onClick={() => reviewMutation.mutate()}
                disabled={reviewMutation.isPending}
                className="mt-3 rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60"
              >
                Mark as reviewed
              </button>
            </div>
          </>
        )}
      </div>
    </OrgShell>
  );
}

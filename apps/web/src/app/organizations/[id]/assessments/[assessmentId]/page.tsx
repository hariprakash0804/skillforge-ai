'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AssessmentStatus } from '@skillforge/shared-types';
import {
  AlertCircle,
  Archive,
  ArrowLeft,
  CheckCircle2,
  Copy,
  Eye,
  Loader2,
  Pencil,
  Rocket,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { OrgShell } from '@/components/shared/org-shell';
import { ApiError } from '@/lib/api-client';
import {
  archiveAssessment,
  duplicateAssessment,
  getAssessment,
  publishAssessment,
} from '@/services/assessments';

export default function AssessmentDetailPage({
  params,
}: {
  params: { id: string; assessmentId: string };
}) {
  const { id, assessmentId } = params;
  const router = useRouter();
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null,
  );

  const query = useQuery({
    queryKey: ['assessment', id, assessmentId],
    queryFn: () => getAssessment(id, assessmentId),
  });

  const publishMutation = useMutation({
    mutationFn: () => publishAssessment(id, assessmentId),
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Assessment published with immutable snapshot.' });
      void queryClient.invalidateQueries({ queryKey: ['assessment', id, assessmentId] });
      void queryClient.invalidateQueries({ queryKey: ['assessments', id] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Unable to publish assessment.',
      });
    },
  });

  const archiveMutation = useMutation({
    mutationFn: () => archiveAssessment(id, assessmentId),
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Assessment archived.' });
      void queryClient.invalidateQueries({ queryKey: ['assessment', id, assessmentId] });
    },
  });

  const duplicateMutation = useMutation({
    mutationFn: () => duplicateAssessment(id, assessmentId),
    onSuccess: (copy) => {
      router.push(`/organizations/${id}/assessments/${copy.id}/edit`);
    },
  });

  return (
    <OrgShell organizationId={id}>
      <div className="space-y-6">
        <Link
          href={`/organizations/${id}/assessments`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-navy-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Assessments
        </Link>

        {query.isLoading && (
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading assessment...
          </div>
        )}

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

        {query.data && (
          <>
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                <div>
                  <span className="rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700">
                    {query.data.status}
                  </span>
                  <h1 className="mt-2 text-2xl font-bold text-navy-900">{query.data.title}</h1>
                  {query.data.description && (
                    <p className="mt-2 text-sm text-slate-600">{query.data.description}</p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <Link
                    href={`/organizations/${id}/assessments/${assessmentId}/preview`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Preview
                  </Link>
                  {query.data.status === AssessmentStatus.DRAFT && (
                    <>
                      <Link
                        href={`/organizations/${id}/assessments/${assessmentId}/edit`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </Link>
                      <button
                        type="button"
                        onClick={() => publishMutation.mutate()}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                      >
                        <Rocket className="h-3.5 w-3.5" />
                        Publish
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => duplicateMutation.mutate()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Duplicate
                  </button>
                  {query.data.status !== AssessmentStatus.ARCHIVED && (
                    <button
                      type="button"
                      onClick={() => archiveMutation.mutate()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50"
                    >
                      <Archive className="h-3.5 w-3.5" />
                      Archive
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-6 grid gap-3 border-t border-slate-100 pt-4 text-sm sm:grid-cols-4">
                <div>
                  <p className="text-xs text-slate-500">Duration</p>
                  <p className="font-semibold text-navy-900">{query.data.durationMinutes} min</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Questions</p>
                  <p className="font-semibold text-navy-900">{query.data.questions?.length ?? 0}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Total marks</p>
                  <p className="font-semibold text-navy-900">{query.data.totalMarks}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Passing marks</p>
                  <p className="font-semibold text-navy-900">{query.data.passingMarks}</p>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </OrgShell>
  );
}

'use client';

import { useParams } from 'next/navigation';

import { useQuery } from '@tanstack/react-query';
import { Clock, Loader2, PlayCircle } from 'lucide-react';
import Link from 'next/link';
import { ProtectedRoute } from '@/components/shared/protected-route';
import { getAttemptDetails } from '@/services/candidate';

export default function AttemptInstructionsPage() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const query = useQuery({
    queryKey: ['attempt-details', attemptId],
    queryFn: () => getAttemptDetails(attemptId),
  });

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-slate-50 px-6 py-14">
        <div className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
          {query.isLoading && (
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading instructions...
            </div>
          )}
          {query.data && (
            <>
              <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">
                Assessment Instructions
              </p>
              <h1 className="mt-2 text-2xl font-bold text-navy-900">
                {query.data.assessmentTitle ?? 'Assessment'}
              </h1>

              <div className="mt-4 inline-flex items-center gap-2 rounded-lg bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700">
                <Clock className="h-4 w-4 text-slate-500" />
                Time remaining: {Math.ceil(query.data.remainingSeconds / 60)} min · Total marks:{' '}
                {query.data.totalMarks}
              </div>

              <div className="mt-5 whitespace-pre-wrap rounded-lg border border-slate-100 bg-slate-50 p-4 text-sm leading-relaxed text-slate-700">
                {query.data.instructions ||
                  'Answer all questions carefully. Your answers are saved automatically as you work.'}
              </div>

              <div className="mt-6 flex justify-end gap-3">
                <Link
                  href="/candidate/assessments"
                  className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Back
                </Link>
                <Link
                  href={`/candidate/attempts/${attemptId}/exam`}
                  className="inline-flex items-center gap-2 rounded-lg bg-navy-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-800"
                >
                  <PlayCircle className="h-4 w-4" />
                  Begin exam
                </Link>
              </div>
            </>
          )}
        </div>
      </div>
    </ProtectedRoute>
  );
}

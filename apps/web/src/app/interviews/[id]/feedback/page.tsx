'use client';

import { useParams } from 'next/navigation';

import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { CandidateShell } from '@/components/shared/candidate-shell';
import { getInterviewFeedback } from '@/services/ai';

export default function InterviewFeedbackPage() {
  const { id } = useParams<{ id: string }>();
  const query = useQuery({
    queryKey: ['interview-feedback', id],
    queryFn: () => getInterviewFeedback(id),
  });

  return (
    <CandidateShell>
      <div className="max-w-2xl space-y-6">
        <Link
          href="/interviews"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-navy-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Interviews
        </Link>

        <h1 className="text-2xl font-bold text-navy-900">Practice Interview Feedback</h1>

        {query.isLoading && (
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading feedback...
          </div>
        )}

        {query.data && (
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-sm text-slate-700">{query.data.overallSummary}</p>

            <div>
              <h2 className="text-sm font-semibold text-navy-900">Recommendations</h2>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600">
                {query.data.recommendations.map((rec, i) => (
                  <li key={i}>{rec}</li>
                ))}
              </ul>
            </div>

            <p className="text-xs text-slate-400">
              Provider: {query.data.provider} ({query.data.model}) · Confidence:{' '}
              {Math.round(query.data.confidence * 100)}%
            </p>
          </div>
        )}
      </div>
    </CandidateShell>
  );
}

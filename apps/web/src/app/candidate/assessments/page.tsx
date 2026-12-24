'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { AssessmentInvitationStatus, AttemptStatus } from '@skillforge/shared-types';
import { Loader2, PlayCircle } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CandidateShell } from '@/components/shared/candidate-shell';
import {
  getCandidateAssessmentsAndAttempts,
  startAssessmentAttempt,
} from '@/services/candidate';

export default function CandidateAssessmentsPage() {
  const router = useRouter();
  const query = useQuery({
    queryKey: ['candidate-overview'],
    queryFn: getCandidateAssessmentsAndAttempts,
  });

  const startMutation = useMutation({
    mutationFn: (assessmentId: string) => startAssessmentAttempt(assessmentId),
    onSuccess: (attempt) => router.push(`/candidate/attempts/${attempt.id}/instructions`),
  });

  const eligibleInvitations = (query.data?.invitations ?? []).filter(
    (inv) =>
      inv.status === AssessmentInvitationStatus.PENDING ||
      inv.status === AssessmentInvitationStatus.ACCEPTED,
  );
  const attempts = query.data?.attempts ?? [];

  return (
    <CandidateShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Assessments</h1>
          <p className="mt-1 text-sm text-slate-600">
            Start invited assessments or resume an active attempt.
          </p>
        </div>

        {query.isLoading ? (
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading assessments...
          </div>
        ) : eligibleInvitations.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            No available assessments at this time.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {eligibleInvitations.map((inv) => {
              const activeAttempt = attempts.find(
                (a) =>
                  a.assessmentId === inv.assessmentId && a.status === AttemptStatus.IN_PROGRESS,
              );
              return (
                <article
                  key={inv.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
                >
                  <div>
                    <p className="text-xs font-medium text-slate-500">
                      {inv.assessment?.organizationName}
                    </p>
                    <h2 className="mt-1 text-base font-semibold text-navy-900">
                      {inv.assessment?.title ?? 'Assessment'}
                    </h2>
                    {inv.assessment?.description && (
                      <p className="mt-2 line-clamp-2 text-sm text-slate-600">
                        {inv.assessment.description}
                      </p>
                    )}
                    <p className="mt-3 text-xs text-slate-500">
                      Duration: {inv.assessment?.durationMinutes} min · Total marks:{' '}
                      {inv.assessment?.totalMarks}
                    </p>
                  </div>

                  <div className="mt-5">
                    {activeAttempt ? (
                      <Link
                        href={`/candidate/attempts/${activeAttempt.id}/exam`}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
                      >
                        <PlayCircle className="h-3.5 w-3.5" />
                        Resume attempt
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => startMutation.mutate(inv.assessmentId)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-4 py-2 text-xs font-semibold text-white hover:bg-navy-800"
                      >
                        <PlayCircle className="h-3.5 w-3.5" />
                        Start assessment
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </CandidateShell>
  );
}

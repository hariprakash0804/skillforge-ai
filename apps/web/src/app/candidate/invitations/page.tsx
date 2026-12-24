'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AssessmentInvitationStatus } from '@skillforge/shared-types';
import { Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { CandidateShell } from '@/components/shared/candidate-shell';
import {
  acceptCandidateInvitation,
  declineCandidateInvitation,
  listCandidateInvitations,
  startAssessmentAttempt,
} from '@/services/candidate';

export default function CandidateInvitationsPage() {
  const queryClient = useQueryClient();
  const router = useRouter();

  const query = useQuery({
    queryKey: ['candidate-invitations'],
    queryFn: listCandidateInvitations,
  });

  const acceptMutation = useMutation({
    mutationFn: (id: string) => acceptCandidateInvitation(id),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['candidate-invitations'] }),
  });

  const declineMutation = useMutation({
    mutationFn: (id: string) => declineCandidateInvitation(id),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['candidate-invitations'] }),
  });

  const startMutation = useMutation({
    mutationFn: (assessmentId: string) => startAssessmentAttempt(assessmentId),
    onSuccess: (attempt) => router.push(`/candidate/attempts/${attempt.id}/instructions`),
  });

  return (
    <CandidateShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Invitations</h1>
          <p className="mt-1 text-sm text-slate-600">
            Respond to assessment invitations sent to your email.
          </p>
        </div>

        {query.isLoading ? (
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading invitations...
          </div>
        ) : (query.data ?? []).length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            You have no assessment invitations right now.
          </div>
        ) : (
          <div className="space-y-3">
            {(query.data ?? []).map((inv) => (
              <div
                key={inv.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center"
              >
                <div>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                    {inv.status}
                  </span>
                  <h2 className="mt-2 text-base font-semibold text-navy-900">
                    {inv.assessment?.title ?? 'Assessment'}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {inv.assessment?.organizationName} · {inv.assessment?.durationMinutes} min ·{' '}
                    Expires {new Date(inv.expiresAt).toLocaleDateString()}
                  </p>
                </div>

                <div className="flex gap-2">
                  {inv.status === AssessmentInvitationStatus.PENDING && (
                    <>
                      <button
                        type="button"
                        onClick={() => declineMutation.mutate(inv.id)}
                        className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Decline
                      </button>
                      <button
                        type="button"
                        onClick={() => acceptMutation.mutate(inv.id)}
                        className="rounded-lg bg-navy-900 px-3 py-2 text-xs font-semibold text-white hover:bg-navy-800"
                      >
                        Accept
                      </button>
                    </>
                  )}
                  {inv.status === AssessmentInvitationStatus.ACCEPTED && (
                    <button
                      type="button"
                      onClick={() => startMutation.mutate(inv.assessmentId)}
                      className="rounded-lg bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-brand-700"
                    >
                      Start / Resume
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </CandidateShell>
  );
}

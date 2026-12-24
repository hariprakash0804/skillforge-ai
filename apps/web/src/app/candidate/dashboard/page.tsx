'use client';

import { useQuery } from '@tanstack/react-query';
import { AssessmentInvitationStatus, AttemptStatus } from '@skillforge/shared-types';
import { CheckCircle2, Clock, Loader2, Mail, PlayCircle } from 'lucide-react';
import Link from 'next/link';
import { CandidateShell } from '@/components/shared/candidate-shell';
import { useAuth } from '@/features/auth/auth-context';
import { getCandidateAssessmentsAndAttempts } from '@/services/candidate';

export default function CandidateDashboardPage() {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: ['candidate-overview'],
    queryFn: getCandidateAssessmentsAndAttempts,
  });

  const invitations = query.data?.invitations ?? [];
  const attempts = query.data?.attempts ?? [];

  const pendingInvites = invitations.filter((i) => i.status === AssessmentInvitationStatus.PENDING);
  const inProgress = attempts.filter((a) => a.status === AttemptStatus.IN_PROGRESS);
  const completed = attempts.filter(
    (a) => a.status === AttemptStatus.SUBMITTED || a.status === AttemptStatus.EVALUATED,
  );

  return (
    <CandidateShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">
            Welcome back{user?.firstName ? `, ${user.firstName}` : ''}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Track your invitations, active attempts, and completed assessments.
          </p>
        </div>

        {query.isLoading ? (
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading your workspace...
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              <Link
                href="/candidate/invitations"
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm hover:border-brand-600/40"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">Pending Invitations</span>
                  <Mail className="h-4 w-4 text-brand-600" />
                </div>
                <p className="mt-2 text-3xl font-bold text-navy-900">{pendingInvites.length}</p>
              </Link>
              <Link
                href="/candidate/assessments"
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm hover:border-brand-600/40"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">In Progress</span>
                  <Clock className="h-4 w-4 text-amber-600" />
                </div>
                <p className="mt-2 text-3xl font-bold text-navy-900">{inProgress.length}</p>
              </Link>
              <Link
                href="/candidate/history"
                className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm hover:border-brand-600/40"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-500">Completed</span>
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                </div>
                <p className="mt-2 text-3xl font-bold text-navy-900">{completed.length}</p>
              </Link>
            </div>

            {inProgress.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="text-base font-semibold text-navy-900">Continue active attempts</h2>
                <div className="mt-4 space-y-3">
                  {inProgress.map((attempt) => (
                    <div
                      key={attempt.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3"
                    >
                      <div>
                        <p className="text-sm font-semibold text-navy-900">
                          {attempt.assessmentTitle ?? 'Assessment'}
                        </p>
                        <p className="text-xs text-slate-500">
                          {Math.ceil(attempt.remainingSeconds / 60)} min remaining
                        </p>
                      </div>
                      <Link
                        href={`/candidate/attempts/${attempt.id}/exam`}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy-800"
                      >
                        <PlayCircle className="h-3.5 w-3.5" />
                        Resume exam
                      </Link>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </CandidateShell>
  );
}

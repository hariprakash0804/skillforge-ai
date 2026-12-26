'use client';

import { useQuery } from '@tanstack/react-query';
import { AssessmentInvitationStatus, AttemptStatus } from '@skillforge/shared-types';
import { CheckCircle2, Clock, Mail, PlayCircle } from 'lucide-react';
import Link from 'next/link';
import { CandidateShell } from '@/components/shared/candidate-shell';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { KpiCard } from '@/components/ui/card';
import { EmptyState, LoadingSkeleton } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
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
      <PageHeader
        eyebrow="Candidate Workspace"
        title={`Welcome back${user?.firstName ? `, ${user.firstName}` : ''}`}
        description="Track your invitations, active attempts, completed assessments, and progress."
      />

      {query.isLoading ? (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <LoadingSkeleton className="h-28" />
            <LoadingSkeleton className="h-28" />
            <LoadingSkeleton className="h-28" />
          </div>
          <LoadingSkeleton className="h-44" />
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <Link href="/candidate/invitations">
              <KpiCard
                label="Pending Invitations"
                value={pendingInvites.length}
                hint="Awaiting your response"
                icon={Mail}
                accent="violet"
              />
            </Link>
            <Link href="/candidate/assessments">
              <KpiCard
                label="In Progress"
                value={inProgress.length}
                hint="Active exam attempts"
                icon={Clock}
                accent="amber"
              />
            </Link>
            <Link href="/candidate/history">
              <KpiCard
                label="Completed"
                value={completed.length}
                hint="Submitted & evaluated"
                icon={CheckCircle2}
                accent="emerald"
              />
            </Link>
          </div>

          {inProgress.length > 0 ? (
            <div className="sf-card p-6">
              <h2 className="text-base font-semibold text-sf-text">Continue active attempts</h2>
              <div className="mt-4 space-y-3">
                {inProgress.map((attempt) => (
                  <div
                    key={attempt.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sf-border bg-sf-bg/60 px-4 py-3.5"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-sf-text">
                          {attempt.assessmentTitle ?? 'Assessment'}
                        </p>
                        <StatusBadge status={attempt.status} />
                      </div>
                      <p className="mt-1 font-mono text-xs text-sf-muted">
                        {Math.ceil(attempt.remainingSeconds / 60)} min remaining
                      </p>
                    </div>
                    <Link href={`/candidate/attempts/${attempt.id}/exam`}>
                      <Button size="sm">
                        <PlayCircle className="h-3.5 w-3.5" />
                        Resume exam
                      </Button>
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <EmptyState
              icon={PlayCircle}
              title="No active assessment attempts"
              description="Check your invitations or available assessments to begin, or practice with an AI interview."
              action={
                <div className="flex flex-wrap justify-center gap-2.5">
                  <Link href="/candidate/assessments">
                    <Button size="sm">View assessments</Button>
                  </Link>
                  <Link href="/interviews">
                    <Button variant="secondary" size="sm">
                      Practice AI interview
                    </Button>
                  </Link>
                </div>
              }
            />
          )}
        </div>
      )}
    </CandidateShell>
  );
}

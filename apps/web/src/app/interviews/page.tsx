'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowRight, MessageSquare, Plus, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { CandidateShell } from '@/components/shared/candidate-shell';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState, LoadingSkeleton } from '@/components/ui/empty-state';
import { PageHeader } from '@/components/ui/page-header';
import { listInterviews } from '@/services/ai';

export default function InterviewsListPage() {
  const query = useQuery({ queryKey: ['interviews'], queryFn: listInterviews });
  const sessions = query.data ?? [];

  return (
    <CandidateShell>
      <PageHeader
        eyebrow="AI Interview Coach"
        title="AI Practice Interviews"
        description="Practice sessions only — never used as autonomous hiring decisions."
        actions={
          <Link href="/interviews/new">
            <Button size="sm">
              <Plus className="h-4 w-4" />
              New practice interview
            </Button>
          </Link>
        }
      />

      {query.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <LoadingSkeleton className="h-36" />
          <LoadingSkeleton className="h-36" />
        </div>
      ) : sessions.length === 0 ? (
        <EmptyState
          icon={Sparkles}
          title="No practice interviews yet"
          description="Start an AI-assisted session to receive adaptive follow-up questions and structured feedback."
          action={
            <Link href="/interviews/new">
              <Button size="sm">
                <Plus className="h-4 w-4" />
                Start first session
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {sessions.map((s) => (
            <Link
              key={s.id}
              href={s.status === 'COMPLETED' ? `/interviews/${s.id}/feedback` : `/interviews/${s.id}`}
              className="sf-card-interactive group flex flex-col justify-between p-5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="accent">Practice</Badge>
                  <StatusBadge status={s.status} />
                </div>
                <h2 className="mt-3.5 flex items-center gap-2 text-base font-semibold text-sf-text transition group-hover:text-[#A78BFA]">
                  <MessageSquare className="h-4 w-4 text-[#A78BFA]" />
                  {s.title}
                </h2>
                <p className="mt-1 text-xs text-sf-muted">
                  {s.topic} · {s.difficulty}
                </p>
              </div>
              <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#A78BFA]">
                {s.status === 'COMPLETED' ? 'View feedback' : 'Continue session'}
                <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </CandidateShell>
  );
}

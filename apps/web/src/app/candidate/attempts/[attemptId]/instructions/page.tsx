'use client';

import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Clock, FileText, Loader2, PlayCircle, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { ProtectedRoute } from '@/components/shared/protected-route';
import { Button } from '@/components/ui/button';
import { SkillForgeLogo } from '@/components/ui/logo';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { getAttemptDetails } from '@/services/candidate';

export default function AttemptInstructionsPage() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const query = useQuery({
    queryKey: ['attempt-details', attemptId],
    queryFn: () => getAttemptDetails(attemptId),
  });

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-sf-bg text-sf-text">
        <header className="border-b border-sf-border bg-sf-secondary">
          <div className="mx-auto flex max-w-4xl items-center justify-between px-6 py-3.5">
            <SkillForgeLogo subtitle="Exam Readiness" />
            <ThemeToggle />
          </div>
        </header>

        <main className="mx-auto max-w-2xl px-5 py-14">
          <div className="sf-glass rounded-2xl border border-sf-border-strong p-8 shadow-sf-elevated">
            {query.isLoading && (
              <div className="flex items-center gap-2 text-sm text-sf-muted">
                <Loader2 className="h-4 w-4 animate-spin text-[#A78BFA]" />
                Loading instructions...
              </div>
            )}
            {query.data && (
              <>
                <p className="text-xs font-semibold uppercase tracking-widest text-[#A78BFA]">
                  Assessment Instructions
                </p>
                <h1 className="mt-2 text-2xl font-bold tracking-tight text-sf-text">
                  {query.data.assessmentTitle ?? 'Assessment'}
                </h1>

                <div className="mt-4 flex flex-wrap gap-2.5 text-xs font-medium">
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-sf-border bg-sf-bg/60 px-3 py-1.5 text-sf-text">
                    <Clock className="h-3.5 w-3.5 text-[#38BDF8]" />
                    {Math.ceil(query.data.remainingSeconds / 60)} min remaining
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-sf-border bg-sf-bg/60 px-3 py-1.5 text-sf-text">
                    <FileText className="h-3.5 w-3.5 text-[#A78BFA]" />
                    Total marks: {query.data.totalMarks}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-emerald-400">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Autosave active
                  </span>
                </div>

                <div className="mt-5 whitespace-pre-wrap rounded-xl border border-sf-border bg-sf-bg/60 p-4 text-sm leading-relaxed text-sf-muted">
                  {query.data.instructions ||
                    'Answer all questions carefully. Your answers are saved automatically as you work.'}
                </div>

                <div className="mt-7 flex justify-end gap-3">
                  <Link href="/candidate/assessments">
                    <Button variant="secondary">Back</Button>
                  </Link>
                  <Link href={`/candidate/attempts/${attemptId}/exam`}>
                    <Button>
                      <PlayCircle className="h-4 w-4" />
                      Begin exam
                    </Button>
                  </Link>
                </div>
              </>
            )}
          </div>
        </main>
      </div>
    </ProtectedRoute>
  );
}

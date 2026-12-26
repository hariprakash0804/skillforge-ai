import { CheckCircle2 } from 'lucide-react';
import Link from 'next/link';
import { AuthShell } from '@/components/shared/auth-shell';

export default function AttemptSubmittedPage() {
  return (
    <AuthShell
      variant="candidate"
      title="Assessment submitted"
      subtitle="Your answers have been recorded securely."
    >
      <div className="flex flex-col items-center text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-500/30 bg-emerald-500/12 text-emerald-400">
          <CheckCircle2 className="h-7 w-7" />
        </div>
        <p className="mt-4 text-sm leading-relaxed text-sf-muted">
          Evaluation results will appear in your history once automated scoring and review are
          complete.
        </p>
        <div className="mt-6 flex w-full gap-2.5">
          <Link
            href="/candidate/history"
            className="flex-1 rounded-xl border border-sf-border-strong bg-sf-card px-4 py-2.5 text-sm font-medium text-sf-text transition hover:bg-sf-elevated"
          >
            View history
          </Link>
          <Link
            href="/candidate/dashboard"
            className="sf-accent-btn flex-1 rounded-xl px-4 py-2.5 text-sm font-semibold"
          >
            Dashboard
          </Link>
        </div>
      </div>
    </AuthShell>
  );
}

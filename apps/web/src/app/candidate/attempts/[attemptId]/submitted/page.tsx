import { CheckCircle2 } from 'lucide-react';
import Link from 'next/link';
import { AuthShell } from '@/components/shared/auth-shell';

export default function AttemptSubmittedPage() {
  return (
    <AuthShell
      title="Assessment submitted"
      subtitle="Your answers have been recorded securely."
    >
      <div className="flex flex-col items-center text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <p className="mt-4 text-sm text-slate-600">
          Evaluation results will appear in your history once automated scoring and review are
          complete.
        </p>
        <div className="mt-6 flex w-full gap-2.5">
          <Link
            href="/candidate/history"
            className="flex-1 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            View history
          </Link>
          <Link
            href="/candidate/dashboard"
            className="flex-1 rounded-lg bg-navy-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-navy-800"
          >
            Dashboard
          </Link>
        </div>
      </div>
    </AuthShell>
  );
}

import { ShieldAlert } from 'lucide-react';
import Link from 'next/link';
import { AuthShell } from '@/components/shared/auth-shell';

export default function UnauthorizedPage() {
  return (
    <AuthShell
      variant="default"
      title="Access denied"
      subtitle="You do not have permission to view this page with your current role."
    >
      <div className="flex flex-col items-center text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-500/30 bg-amber-500/12 text-amber-400">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <p className="mt-4 text-sm leading-relaxed text-sf-muted">
          If you believe this is a mistake, contact your organization administrator or sign in with
          an authorized account.
        </p>
        <div className="mt-6 flex w-full flex-col gap-2.5 sm:flex-row">
          <Link
            href="/"
            className="flex-1 rounded-xl border border-sf-border-strong bg-sf-card px-4 py-2.5 text-sm font-medium text-sf-text transition hover:bg-sf-elevated"
          >
            Go home
          </Link>
          <Link
            href="/login"
            className="sf-accent-btn flex-1 rounded-xl px-4 py-2.5 text-sm font-semibold"
          >
            Switch account
          </Link>
        </div>
      </div>
    </AuthShell>
  );
}

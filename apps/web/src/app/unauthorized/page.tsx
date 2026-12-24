import { ShieldAlert } from 'lucide-react';
import Link from 'next/link';
import { AuthShell } from '@/components/shared/auth-shell';

export default function UnauthorizedPage() {
  return (
    <AuthShell
      title="Access denied"
      subtitle="You do not have permission to view this page with your current role."
    >
      <div className="flex flex-col items-center text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-600">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <p className="mt-4 text-sm text-slate-600">
          If you believe this is a mistake, contact your organization administrator or sign in with
          an authorized account.
        </p>
        <div className="mt-6 flex w-full flex-col gap-2.5 sm:flex-row">
          <Link
            href="/"
            className="flex-1 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Go home
          </Link>
          <Link
            href="/login"
            className="flex-1 rounded-lg bg-navy-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-navy-800"
          >
            Switch account
          </Link>
        </div>
      </div>
    </AuthShell>
  );
}

'use client';

import { LogOut, User } from 'lucide-react';
import Link from 'next/link';
import { useAuth } from '@/features/auth/auth-context';

export function AuthHeaderActions() {
  const { user, isLoading, logout } = useAuth();

  if (isLoading) {
    return <div className="h-9 w-36 animate-pulse rounded-lg bg-slate-100" />;
  }

  if (user) {
    return (
      <div className="flex items-center gap-2.5">
        {user.role === 'SUPER_ADMIN' && (
          <Link
            href="/admin/dashboard"
            className="rounded-lg bg-brand-50 px-3 py-2 text-xs font-semibold text-brand-700 hover:bg-brand-50/80"
          >
            Admin
          </Link>
        )}
        <Link
          href="/candidate/dashboard"
          className="rounded-lg px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
        >
          Candidate
        </Link>
        <Link
          href="/organizations"
          className="rounded-lg px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
        >
          Organizations
        </Link>
        <div className="hidden items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs sm:flex">
          <User className="h-3.5 w-3.5 text-slate-500" />
          <span className="font-medium text-navy-900">{user.name || user.email}</span>
          <span className="rounded bg-brand-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-brand-700">
            {user.role.replace('_', ' ')}
          </span>
        </div>
        <button
          type="button"
          onClick={() => void logout()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2.5">
      <Link
        href="/login"
        className="rounded-lg px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
      >
        Sign in
      </Link>
      <Link
        href="/register"
        className="rounded-lg bg-navy-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-navy-800"
      >
        Create account
      </Link>
    </div>
  );
}

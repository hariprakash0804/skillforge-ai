'use client';

import { LogOut, ShieldCheck, User } from 'lucide-react';
import Link from 'next/link';
import { ThemeToggle } from '@/components/ui/theme-toggle';
import { useAuth } from '@/features/auth/auth-context';

export function AuthHeaderActions() {
  const { user, isLoading, logout } = useAuth();

  if (isLoading) {
    return (
      <div className="flex items-center gap-2">
        <ThemeToggle />
        <div className="sf-skeleton h-9 w-36 rounded-lg" />
      </div>
    );
  }

  if (user) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        {user.role === 'SUPER_ADMIN' && (
          <Link
            href="/admin/dashboard"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#7C5CFF]/30 bg-[#7C5CFF]/15 px-3 py-2 text-xs font-semibold text-[#A78BFA] transition hover:bg-[#7C5CFF]/25"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            Admin
          </Link>
        )}
        <Link
          href="/candidate/dashboard"
          className="rounded-lg px-3 py-2 text-xs font-medium text-sf-muted transition hover:bg-sf-elevated hover:text-sf-text"
        >
          Candidate
        </Link>
        <Link
          href="/organizations"
          className="rounded-lg px-3 py-2 text-xs font-medium text-sf-muted transition hover:bg-sf-elevated hover:text-sf-text"
        >
          Organizations
        </Link>
        <div className="hidden items-center gap-2 rounded-lg border border-sf-border bg-sf-card px-3 py-1.5 text-xs sm:flex">
          <User className="h-3.5 w-3.5 text-sf-subtle" />
          <span className="font-medium text-sf-text">{user.name || user.email}</span>
          <span className="rounded-full bg-[#7C5CFF]/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-[#A78BFA]">
            {user.role.replace(/_/g, ' ')}
          </span>
        </div>
        <ThemeToggle />
        <button
          type="button"
          onClick={() => void logout()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-sf-border bg-sf-card px-3 py-2 text-xs font-medium text-sf-muted transition hover:border-sf-border-strong hover:bg-sf-elevated hover:text-sf-text"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <ThemeToggle />
      <Link
        href="/organization/login"
        className="rounded-lg px-3 py-2 text-sm font-medium text-sf-muted transition hover:bg-sf-elevated hover:text-sf-text"
      >
        Organization Login
      </Link>
      <Link
        href="/organization/register"
        className="hidden rounded-lg border border-sf-border-strong bg-sf-card px-3 py-2 text-sm font-medium text-sf-text transition hover:bg-sf-elevated sm:inline-flex"
      >
        Organization Registration
      </Link>
      <Link
        href="/login"
        className="rounded-lg px-3 py-2 text-sm font-medium text-sf-muted transition hover:bg-sf-elevated hover:text-sf-text"
      >
        Sign in
      </Link>
      <Link
        href="/register"
        className="sf-accent-btn inline-flex h-9 items-center rounded-lg px-4 text-sm font-semibold"
      >
        Create account
      </Link>
    </div>
  );
}

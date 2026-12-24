'use client';

import {
  Award,
  ClipboardList,
  History,
  LayoutDashboard,
  Mail,
  MessageSquare,
  UserCircle,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { AuthHeaderActions } from '@/components/shared/auth-header-actions';
import { ProtectedRoute } from '@/components/shared/protected-route';

const NAV_ITEMS = [
  { href: '/candidate/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/candidate/assessments', label: 'Assessments', icon: ClipboardList },
  { href: '/candidate/invitations', label: 'Invitations', icon: Mail },
  { href: '/candidate/results', label: 'Results', icon: Award },
  { href: '/candidate/analytics', label: 'Analytics', icon: LayoutDashboard },
  { href: '/interviews', label: 'Interviews', icon: MessageSquare },
  { href: '/candidate/history', label: 'History', icon: History },
  { href: '/candidate/profile', label: 'Profile', icon: UserCircle },
];

export function CandidateShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-slate-50">
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-3.5">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy-900 text-xs font-bold text-white">
                SF
              </div>
              <span className="text-sm font-semibold text-navy-900">
                SkillForge <span className="text-slate-400">· Candidate Portal</span>
              </span>
            </Link>
            <AuthHeaderActions />
          </div>
        </header>

        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-6 py-8 md:flex-row">
          <aside className="w-full shrink-0 md:w-52">
            <nav aria-label="Candidate navigation" className="space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                      active
                        ? 'bg-brand-50 text-brand-700'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-navy-900'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </aside>
          <main className="min-w-0 flex-1">{children}</main>
        </div>
      </div>
    </ProtectedRoute>
  );
}

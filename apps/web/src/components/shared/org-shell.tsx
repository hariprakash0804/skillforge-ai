'use client';

import { useQuery } from '@tanstack/react-query';
import {
  BarChart3,
  Building2,
  ClipboardList,
  HelpCircle,
  LayoutDashboard,
  Mail,
  Settings,
  Sparkles,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { AuthHeaderActions } from '@/components/shared/auth-header-actions';
import { ProtectedRoute } from '@/components/shared/protected-route';
import { listOrganizations } from '@/services/organizations';

interface OrgShellProps {
  organizationId: string;
  children: ReactNode;
}

export function OrgShell({ organizationId, children }: OrgShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: organizations = [] } = useQuery({
    queryKey: ['organizations'],
    queryFn: listOrganizations,
  });

  const navItems = [
    { href: `/organizations/${organizationId}`, label: 'Overview', icon: LayoutDashboard },
    { href: `/organizations/${organizationId}/assessments`, label: 'Assessments', icon: ClipboardList },
    { href: `/organizations/${organizationId}/evaluations`, label: 'Evaluations', icon: BarChart3 },
    { href: `/organizations/${organizationId}/analytics`, label: 'Analytics', icon: BarChart3 },
    { href: `/organizations/${organizationId}/questions`, label: 'Question Bank', icon: HelpCircle },
    { href: `/organizations/${organizationId}/ai`, label: 'AI Studio', icon: Sparkles },
    { href: `/organizations/${organizationId}/members`, label: 'Members', icon: Users },
    { href: `/organizations/${organizationId}/invitations`, label: 'Invitations', icon: Mail },
    { href: `/organizations/${organizationId}/settings`, label: 'Settings', icon: Settings },
  ];

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-slate-50">
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-3.5">
            <div className="flex items-center gap-4">
              <Link href="/" className="flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy-900 text-xs font-bold text-white">
                  SF
                </div>
                <span className="hidden text-sm font-semibold text-navy-900 sm:inline">
                  SkillForge AI
                </span>
              </Link>

              <span className="text-slate-300">/</span>

              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-slate-400" />
                <select
                  aria-label="Switch organization"
                  value={organizationId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    if (nextId === '__new__') {
                      router.push('/organizations/new');
                    } else {
                      router.push(`/organizations/${nextId}`);
                    }
                  }}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-sm font-medium text-navy-900 focus:border-brand-600 focus:outline-none"
                >
                  {organizations.map((org) => (
                    <option key={org.id} value={org.id}>
                      {org.name}
                    </option>
                  ))}
                  <option value="__new__">+ New organization</option>
                </select>
              </div>
            </div>

            <AuthHeaderActions />
          </div>
        </header>

        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-6 py-8 md:flex-row">
          <aside className="w-full shrink-0 md:w-56">
            <nav aria-label="Organization navigation" className="space-y-1">
              {navItems.map((item) => {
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

'use client';

import { UserRole } from '@skillforge/shared-types';
import { Building2, LayoutDashboard, ShieldCheck, Users } from 'lucide-react';
import type { ReactNode } from 'react';
import { AppShell, type ShellNavGroup } from '@/components/shared/app-shell';
import { ProtectedRoute } from '@/components/shared/protected-route';

const ADMIN_GROUPS: ShellNavGroup[] = [
  {
    label: 'Platform',
    items: [
      { href: '/admin/dashboard', label: 'Overview', icon: LayoutDashboard, exact: true },
      { href: '/admin/organizations', label: 'Organizations', icon: Building2 },
      { href: '/admin/users', label: 'Users', icon: Users },
    ],
  },
  {
    label: 'Governance',
    items: [
      { href: '/organizations', label: 'All Workspaces', icon: ShieldCheck, exact: true },
    ],
  },
];

export function AdminShell({ children }: { children: ReactNode }) {
  return (
    <ProtectedRoute allowedRoles={[UserRole.SUPER_ADMIN]}>
      <AppShell portalLabel="Super Admin" groups={ADMIN_GROUPS}>
        {children}
      </AppShell>
    </ProtectedRoute>
  );
}

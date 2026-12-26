'use client';

import { useQuery } from '@tanstack/react-query';
import {
  BarChart3,
  Building2,
  ClipboardCheck,
  ClipboardList,
  HelpCircle,
  LayoutDashboard,
  Mail,
  Settings,
  Sparkles,
  Users,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import type { ReactNode } from 'react';
import { AppShell, type ShellNavGroup } from '@/components/shared/app-shell';
import { ProtectedRoute } from '@/components/shared/protected-route';
import { listOrganizations } from '@/services/organizations';

interface OrgShellProps {
  organizationId: string;
  children: ReactNode;
}

export function OrgShell({ organizationId, children }: OrgShellProps) {
  const router = useRouter();
  const { data: organizations = [] } = useQuery({
    queryKey: ['organizations'],
    queryFn: listOrganizations,
  });

  const groups: ShellNavGroup[] = [
    {
      label: 'Workspace',
      items: [
        {
          href: `/organizations/${organizationId}`,
          label: 'Overview',
          icon: LayoutDashboard,
          exact: true,
        },
        {
          href: `/organizations/${organizationId}/analytics`,
          label: 'Analytics',
          icon: BarChart3,
        },
      ],
    },
    {
      label: 'Assessments',
      items: [
        {
          href: `/organizations/${organizationId}/assessments`,
          label: 'Assessments',
          icon: ClipboardList,
        },
        {
          href: `/organizations/${organizationId}/questions`,
          label: 'Question Bank',
          icon: HelpCircle,
        },
        {
          href: `/organizations/${organizationId}/evaluations`,
          label: 'Evaluations',
          icon: ClipboardCheck,
        },
      ],
    },
    {
      label: 'Intelligence',
      items: [
        {
          href: `/organizations/${organizationId}/ai`,
          label: 'AI Studio',
          icon: Sparkles,
        },
      ],
    },
    {
      label: 'Organization',
      items: [
        {
          href: `/organizations/${organizationId}/members`,
          label: 'Members',
          icon: Users,
        },
        {
          href: `/organizations/${organizationId}/invitations`,
          label: 'Invitations',
          icon: Mail,
        },
        {
          href: `/organizations/${organizationId}/settings`,
          label: 'Settings',
          icon: Settings,
        },
      ],
    },
  ];

  const orgSwitcher = (
    <div className="flex items-center gap-2 rounded-xl border border-sf-border bg-sf-bg/60 px-2.5 py-2">
      <Building2 className="h-4 w-4 shrink-0 text-[#A78BFA]" />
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
        className="w-full min-w-0 bg-transparent text-xs font-semibold text-sf-text focus:outline-none"
      >
        {organizations.map((org) => (
          <option key={org.id} value={org.id}>
            {org.name}
          </option>
        ))}
        <option value="__new__">+ New organization</option>
      </select>
    </div>
  );

  return (
    <ProtectedRoute>
      <AppShell portalLabel="Organization" groups={groups} sidebarTopSlot={orgSwitcher}>
        {children}
      </AppShell>
    </ProtectedRoute>
  );
}

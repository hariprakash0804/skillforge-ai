'use client';

import {
  Award,
  BarChart3,
  ClipboardList,
  History,
  LayoutDashboard,
  Mail,
  MessageSquare,
  UserCircle,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { AppShell, type ShellNavGroup } from '@/components/shared/app-shell';
import { ProtectedRoute } from '@/components/shared/protected-route';

const CANDIDATE_GROUPS: ShellNavGroup[] = [
  {
    label: 'Overview',
    items: [
      { href: '/candidate/dashboard', label: 'Dashboard', icon: LayoutDashboard, exact: true },
      { href: '/candidate/analytics', label: 'Analytics', icon: BarChart3 },
    ],
  },
  {
    label: 'Assessments',
    items: [
      { href: '/candidate/assessments', label: 'Assessments', icon: ClipboardList },
      { href: '/candidate/invitations', label: 'Invitations', icon: Mail },
      { href: '/candidate/results', label: 'Results', icon: Award },
      { href: '/candidate/history', label: 'History', icon: History },
    ],
  },
  {
    label: 'Practice & Account',
    items: [
      { href: '/interviews', label: 'AI Interviews', icon: MessageSquare },
      { href: '/candidate/profile', label: 'Profile', icon: UserCircle },
    ],
  },
];

export function CandidateShell({ children }: { children: ReactNode }) {
  return (
    <ProtectedRoute>
      <AppShell portalLabel="Candidate Portal" groups={CANDIDATE_GROUPS}>
        {children}
      </AppShell>
    </ProtectedRoute>
  );
}

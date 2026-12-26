'use client';

import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowUpRight,
  BarChart3,
  ClipboardCheck,
  ClipboardList,
  Globe,
  HelpCircle,
  Mail,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { OrgShell } from '@/components/shared/org-shell';
import { Badge } from '@/components/ui/badge';
import { KpiCard } from '@/components/ui/card';
import { ErrorBanner, LoadingSkeleton } from '@/components/ui/empty-state';
import {
  getOrganization,
  listOrganizationInvitations,
  listOrganizationMembers,
} from '@/services/organizations';

export default function OrganizationDashboardPage() {
  const { id } = useParams<{ id: string }>();

  const orgQuery = useQuery({
    queryKey: ['organization', id],
    queryFn: () => getOrganization(id),
  });

  const membersQuery = useQuery({
    queryKey: ['organization-members', id],
    queryFn: () => listOrganizationMembers(id),
  });

  const invitationsQuery = useQuery({
    queryKey: ['organization-invitations', id],
    queryFn: () => listOrganizationInvitations(id),
  });

  const pendingInvites =
    invitationsQuery.data?.filter(
      (inv) => !inv.acceptedAt && !inv.revokedAt && new Date(inv.expiresAt) > new Date(),
    ).length ?? 0;

  const quickActions = [
    {
      href: `/organizations/${id}/assessments`,
      title: 'Assessments',
      desc: 'Create, publish, and duplicate technical assessments.',
      icon: ClipboardList,
    },
    {
      href: `/organizations/${id}/questions`,
      title: 'Question Bank',
      desc: 'Manage reusable MCQ, short-answer, and coding questions.',
      icon: HelpCircle,
    },
    {
      href: `/organizations/${id}/evaluations`,
      title: 'Evaluations',
      desc: 'Review automated grading queues and manual overrides.',
      icon: ClipboardCheck,
    },
    {
      href: `/organizations/${id}/analytics`,
      title: 'Analytics',
      desc: 'Track pass rates, score distributions, and CSV exports.',
      icon: BarChart3,
    },
    {
      href: `/organizations/${id}/ai`,
      title: 'AI Studio',
      desc: 'Generate draft questions, blueprints, and insights.',
      icon: Sparkles,
    },
    {
      href: `/organizations/${id}/members`,
      title: 'Team & Roles',
      desc: 'Manage admins, recruiters, and access permissions.',
      icon: Users,
    },
  ];

  return (
    <OrgShell organizationId={id}>
      {orgQuery.isLoading && (
        <div className="space-y-4">
          <LoadingSkeleton className="h-32" />
          <div className="grid gap-4 sm:grid-cols-2">
            <LoadingSkeleton className="h-28" />
            <LoadingSkeleton className="h-28" />
          </div>
        </div>
      )}

      {orgQuery.isError && (
        <ErrorBanner
          message={
            orgQuery.error instanceof Error ? orgQuery.error.message : 'Unable to load organization.'
          }
        />
      )}

      {orgQuery.data && (
        <div className="space-y-6">
          <div className="sf-glass relative overflow-hidden rounded-2xl border border-sf-border-strong p-6">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-20 -top-20 h-52 w-52 rounded-full bg-[#7C5CFF]/15 blur-3xl"
            />
            <div className="relative flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div>
                <h1 className="text-2xl font-bold tracking-tight text-sf-text sm:text-3xl">
                  {orgQuery.data.name}
                </h1>
                <p className="mt-1 font-mono text-xs text-sf-subtle">/{orgQuery.data.slug}</p>
                {orgQuery.data.description && (
                  <p className="mt-3 max-w-2xl text-sm text-sf-muted">
                    {orgQuery.data.description}
                  </p>
                )}
                {orgQuery.data.website && (
                  <a
                    href={orgQuery.data.website}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#A78BFA] hover:underline"
                  >
                    <Globe className="h-3.5 w-3.5" />
                    {orgQuery.data.website}
                  </a>
                )}
              </div>

              {orgQuery.data.myRole && (
                <Badge variant="accent" className="px-3 py-1">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {orgQuery.data.myRole.replace(/_/g, ' ')}
                </Badge>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Link href={`/organizations/${id}/members`}>
              <KpiCard
                label="Active & Suspended Members"
                value={membersQuery.isLoading ? '—' : (membersQuery.data?.length ?? 0)}
                hint="Manage roles and access"
                icon={Users}
                accent="violet"
              />
            </Link>
            <Link href={`/organizations/${id}/invitations`}>
              <KpiCard
                label="Pending Invitations"
                value={invitationsQuery.isLoading ? '—' : pendingInvites}
                hint="View or revoke active invites"
                icon={Mail}
                accent="cyan"
              />
            </Link>
          </div>

          <div>
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-sf-subtle">
              Workspace Modules
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {quickActions.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="sf-card-interactive group flex flex-col justify-between p-5"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#7C5CFF]/25 bg-[#7C5CFF]/12 text-[#A78BFA]">
                          <Icon className="h-4 w-4" />
                        </div>
                        <ArrowUpRight className="h-4 w-4 text-sf-subtle transition group-hover:text-sf-text" />
                      </div>
                      <h3 className="mt-4 text-sm font-semibold text-sf-text">{item.title}</h3>
                      <p className="mt-1 text-xs leading-relaxed text-sf-muted">{item.desc}</p>
                    </div>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </OrgShell>
  );
}

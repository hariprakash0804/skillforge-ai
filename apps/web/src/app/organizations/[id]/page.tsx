'use client';

import { useParams } from 'next/navigation';

import { useQuery } from '@tanstack/react-query';
import { Globe, Loader2, Mail, ShieldCheck, Users } from 'lucide-react';
import Link from 'next/link';
import { OrgShell } from '@/components/shared/org-shell';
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

  return (
    <OrgShell organizationId={id}>
      {orgQuery.isLoading && (
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading organization workspace...
        </div>
      )}

      {orgQuery.isError && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {orgQuery.error instanceof Error
            ? orgQuery.error.message
            : 'Unable to load organization.'}
        </div>
      )}

      {orgQuery.data && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div>
                <h1 className="text-2xl font-bold text-navy-900">{orgQuery.data.name}</h1>
                <p className="mt-1 text-xs font-medium text-slate-500">/{orgQuery.data.slug}</p>
                {orgQuery.data.description && (
                  <p className="mt-3 max-w-2xl text-sm text-slate-600">
                    {orgQuery.data.description}
                  </p>
                )}
                {orgQuery.data.website && (
                  <a
                    href={orgQuery.data.website}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-brand-600 hover:underline"
                  >
                    <Globe className="h-3.5 w-3.5" />
                    {orgQuery.data.website}
                  </a>
                )}
              </div>

              {orgQuery.data.myRole && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {orgQuery.data.myRole.replace('_', ' ')}
                </span>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Link
              href={`/organizations/${id}/members`}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-brand-600/40"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-600">Active & Suspended Members</span>
                <Users className="h-4 w-4 text-brand-600" />
              </div>
              <p className="mt-2 text-3xl font-bold text-navy-900">
                {membersQuery.isLoading ? '—' : (membersQuery.data?.length ?? 0)}
              </p>
            </Link>

            <Link
              href={`/organizations/${id}/invitations`}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-brand-600/40"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-600">Pending Invitations</span>
                <Mail className="h-4 w-4 text-brand-600" />
              </div>
              <p className="mt-2 text-3xl font-bold text-navy-900">
                {invitationsQuery.isLoading ? '—' : pendingInvites}
              </p>
            </Link>
          </div>
        </div>
      )}
    </OrgShell>
  );
}

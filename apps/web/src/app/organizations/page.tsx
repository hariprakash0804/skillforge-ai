'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Building2, Loader2, MailCheck, Plus } from 'lucide-react';
import Link from 'next/link';
import { AuthHeaderActions } from '@/components/shared/auth-header-actions';
import { ProtectedRoute } from '@/components/shared/protected-route';
import { listOrganizations } from '@/services/organizations';

export default function OrganizationsPage() {
  const { data: organizations, isLoading, isError, error } = useQuery({
    queryKey: ['organizations'],
    queryFn: listOrganizations,
  });

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-slate-50">
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
            <Link href="/" className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-900 text-sm font-bold text-white">
                SF
              </div>
              <span className="text-base font-semibold text-navy-900">SkillForge AI</span>
            </Link>
            <AuthHeaderActions />
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-6 py-10">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-2xl font-bold text-navy-900">Organizations</h1>
              <p className="mt-1 text-sm text-slate-600">
                Select a workspace or create a new organization.
              </p>
            </div>
            <div className="flex flex-wrap gap-2.5">
              <Link
                href="/invitations/accept"
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <MailCheck className="h-4 w-4" />
                Accept invitation
              </Link>
              <Link
                href="/organizations/new"
                className="inline-flex items-center gap-2 rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800"
              >
                <Plus className="h-4 w-4" />
                New organization
              </Link>
            </div>
          </div>

          {isLoading && (
            <div className="mt-12 flex items-center justify-center text-slate-500">
              <Loader2 className="mr-2 h-5 w-5 animate-spin" />
              Loading organizations...
            </div>
          )}

          {isError && (
            <div className="mt-8 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {error instanceof Error ? error.message : 'Failed to load organizations.'}
            </div>
          )}

          {!isLoading && !isError && organizations && organizations.length === 0 && (
            <div className="mt-10 rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
              <Building2 className="mx-auto h-10 w-10 text-slate-400" />
              <h2 className="mt-4 text-base font-semibold text-navy-900">No organizations yet</h2>
              <p className="mt-1 text-sm text-slate-600">
                Create your first organization workspace or accept an invitation from your team.
              </p>
              <Link
                href="/organizations/new"
                className="mt-5 inline-flex items-center gap-2 rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800"
              >
                <Plus className="h-4 w-4" />
                Create organization
              </Link>
            </div>
          )}

          {!isLoading && organizations && organizations.length > 0 && (
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {organizations.map((org) => (
                <Link
                  key={org.id}
                  href={`/organizations/${org.id}`}
                  className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-brand-600/40 hover:shadow-md"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                        <Building2 className="h-5 w-5" />
                      </div>
                      {org.myRole && (
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-slate-700">
                          {org.myRole.replace('_', ' ')}
                        </span>
                      )}
                    </div>
                    <h2 className="mt-4 text-base font-semibold text-navy-900 group-hover:text-brand-700">
                      {org.name}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">/{org.slug}</p>
                    {org.description && (
                      <p className="mt-2 line-clamp-2 text-sm text-slate-600">{org.description}</p>
                    )}
                  </div>

                  <div className="mt-5 flex items-center text-xs font-semibold text-brand-600">
                    Open workspace
                    <ArrowRight className="ml-1 h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </main>
      </div>
    </ProtectedRoute>
  );
}

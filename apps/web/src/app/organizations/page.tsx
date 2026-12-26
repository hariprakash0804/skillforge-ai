'use client';

import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Building2, MailCheck, Plus } from 'lucide-react';
import Link from 'next/link';
import { AuthHeaderActions } from '@/components/shared/auth-header-actions';
import { ProtectedRoute } from '@/components/shared/protected-route';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '@/components/ui/empty-state';
import { SkillForgeLogo } from '@/components/ui/logo';
import { MotionPage } from '@/components/ui/motion';
import { PageHeader } from '@/components/ui/page-header';
import { listOrganizations } from '@/services/organizations';

export default function OrganizationsPage() {
  const { data: organizations, isLoading, isError, error } = useQuery({
    queryKey: ['organizations'],
    queryFn: listOrganizations,
  });

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-sf-bg text-sf-text">
        <header className="sf-glass-strong sticky top-0 z-30 border-b border-sf-border">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-3.5 sm:px-6 lg:px-8">
            <SkillForgeLogo subtitle="Workspaces" />
            <AuthHeaderActions />
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-5 py-10 sm:px-6 lg:px-8">
          <MotionPage>
            <PageHeader
              eyebrow="Multi-Tenant Workspaces"
              title="Organizations"
              description="Select an organization workspace or create a new one for your hiring team."
              actions={
                <>
                  <Link href="/invitations/accept">
                    <Button variant="secondary" size="sm">
                      <MailCheck className="h-4 w-4" />
                      Accept invitation
                    </Button>
                  </Link>
                  <Link href="/organizations/new">
                    <Button size="sm">
                      <Plus className="h-4 w-4" />
                      New organization
                    </Button>
                  </Link>
                </>
              }
            />

            {isLoading && (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <LoadingSkeleton key={i} className="h-44" />
                ))}
              </div>
            )}

            {isError && (
              <ErrorBanner
                message={error instanceof Error ? error.message : 'Failed to load organizations.'}
              />
            )}

            {!isLoading && !isError && organizations && organizations.length === 0 && (
              <EmptyState
                icon={Building2}
                title="No organizations yet"
                description="Create your first organization workspace or accept an invitation from your team."
                action={
                  <Link href="/organizations/new">
                    <Button>
                      <Plus className="h-4 w-4" />
                      Create organization
                    </Button>
                  </Link>
                }
              />
            )}

            {!isLoading && organizations && organizations.length > 0 && (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {organizations.map((org) => (
                  <Link
                    key={org.id}
                    href={`/organizations/${org.id}`}
                    className="sf-card-interactive group flex flex-col justify-between p-6"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#7C5CFF]/30 bg-[#7C5CFF]/15 text-[#A78BFA]">
                          <Building2 className="h-5 w-5" />
                        </div>
                        {org.myRole && (
                          <Badge variant="accent">{org.myRole.replace(/_/g, ' ')}</Badge>
                        )}
                      </div>
                      <h2 className="mt-4 text-base font-semibold text-sf-text transition group-hover:text-[#A78BFA]">
                        {org.name}
                      </h2>
                      <p className="mt-0.5 font-mono text-xs text-sf-subtle">/{org.slug}</p>
                      {org.description && (
                        <p className="mt-2.5 line-clamp-2 text-sm text-sf-muted">
                          {org.description}
                        </p>
                      )}
                    </div>

                    <div className="mt-5 flex items-center text-xs font-semibold text-[#A78BFA]">
                      Open workspace
                      <ArrowRight className="ml-1 h-3.5 w-3.5 transition group-hover:translate-x-1" />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </MotionPage>
        </main>
      </div>
    </ProtectedRoute>
  );
}

'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, Search } from 'lucide-react';
import { useState } from 'react';
import { AdminShell } from '@/components/shared/admin-shell';
import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState, LoadingSkeleton } from '@/components/ui/empty-state';
import { Input } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { listAdminOrganizations, updateAdminOrgStatus } from '@/services/analytics';

export default function AdminOrganizationsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const query = useQuery({
    queryKey: ['admin-orgs', search],
    queryFn: () => listAdminOrganizations(search),
  });

  const statusMutation = useMutation({
    mutationFn: (vars: { id: string; status: string }) =>
      updateAdminOrgStatus(vars.id, vars.status),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin-orgs'] }),
  });

  const items = query.data?.items ?? [];

  return (
    <AdminShell>
      <PageHeader
        eyebrow="Platform Governance"
        title="Manage Organizations"
        description="Search workspaces, review membership counts, and manage lifecycle status."
        breadcrumbs={[
          { label: 'Admin', href: '/admin/dashboard' },
          { label: 'Organizations' },
        ]}
      />

      <div className="mb-5 max-w-md relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sf-subtle" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search organizations..."
          className="pl-10"
        />
      </div>

      {query.isLoading ? (
        <LoadingSkeleton className="h-64" />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No organizations found"
          description="Try adjusting your search filter."
        />
      ) : (
        <div className="sf-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-sf-border bg-sf-bg/60 text-xs font-semibold uppercase tracking-wider text-sf-subtle">
                <tr>
                  <th className="px-5 py-3.5">Organization</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Members</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sf-border">
                {items.map((o) => (
                  <tr key={o.id} className="transition-colors hover:bg-sf-elevated/50">
                    <td className="px-5 py-4 font-medium text-sf-text">{o.name}</td>
                    <td className="px-5 py-4">
                      <StatusBadge status={o.status} />
                    </td>
                    <td className="px-5 py-4 font-mono text-xs text-sf-muted">{o._count.members}</td>
                    <td className="px-5 py-4 text-right">
                      <Button
                        variant={o.status === 'ACTIVE' ? 'danger' : 'secondary'}
                        size="sm"
                        loading={statusMutation.isPending}
                        onClick={() =>
                          statusMutation.mutate({
                            id: o.id,
                            status: o.status === 'ACTIVE' ? 'ARCHIVED' : 'ACTIVE',
                          })
                        }
                      >
                        {o.status === 'ACTIVE' ? 'Archive' : 'Reactivate'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AdminShell>
  );
}

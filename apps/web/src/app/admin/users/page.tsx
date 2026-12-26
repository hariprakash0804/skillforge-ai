'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { UserRole } from '@skillforge/shared-types';
import { Search, Users } from 'lucide-react';
import { useState } from 'react';
import { AdminShell } from '@/components/shared/admin-shell';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState, LoadingSkeleton } from '@/components/ui/empty-state';
import { Input, Select } from '@/components/ui/input';
import { PageHeader } from '@/components/ui/page-header';
import { listAdminUsers, updateAdminUserStatus } from '@/services/analytics';

export default function AdminUsersPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const query = useQuery({
    queryKey: ['admin-users', search, role],
    queryFn: () => listAdminUsers(search, role),
  });

  const statusMutation = useMutation({
    mutationFn: (vars: { id: string; status: string }) =>
      updateAdminUserStatus(vars.id, vars.status),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['admin-users'] }),
  });

  const items = query.data?.items ?? [];

  return (
    <AdminShell>
      <PageHeader
        eyebrow="Platform Governance"
        title="Manage Users"
        description="Search accounts, filter by role, and manage suspension state with audit logging."
        breadcrumbs={[
          { label: 'Admin', href: '/admin/dashboard' },
          { label: 'Users' },
        ]}
      />

      <div className="mb-5 flex flex-wrap gap-3">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-sf-subtle" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email..."
            className="pl-10"
          />
        </div>
        <Select value={role} onChange={(e) => setRole(e.target.value)} className="w-full sm:w-56">
          <option value="">All roles</option>
          {Object.values(UserRole).map((r) => (
            <option key={r} value={r}>
              {r.replace(/_/g, ' ')}
            </option>
          ))}
        </Select>
      </div>

      {query.isLoading ? (
        <LoadingSkeleton className="h-64" />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No users found"
          description="Try adjusting your search query or role filter."
        />
      ) : (
        <div className="sf-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-sf-border bg-sf-bg/60 text-xs font-semibold uppercase tracking-wider text-sf-subtle">
                <tr>
                  <th className="px-5 py-3.5">User</th>
                  <th className="px-5 py-3.5">Role</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sf-border">
                {items.map((u) => (
                  <tr key={u.id} className="transition-colors hover:bg-sf-elevated/50">
                    <td className="px-5 py-4">
                      <p className="font-medium text-sf-text">
                        {u.firstName} {u.lastName}
                      </p>
                      <p className="text-xs text-sf-muted">{u.email}</p>
                    </td>
                    <td className="px-5 py-4">
                      <Badge variant="accent">{u.role.replace(/_/g, ' ')}</Badge>
                    </td>
                    <td className="px-5 py-4">
                      <StatusBadge status={u.status} />
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Button
                        variant={u.status === 'ACTIVE' ? 'danger' : 'secondary'}
                        size="sm"
                        loading={statusMutation.isPending}
                        onClick={() =>
                          statusMutation.mutate({
                            id: u.id,
                            status: u.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE',
                          })
                        }
                      >
                        {u.status === 'ACTIVE' ? 'Suspend' : 'Reactivate'}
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

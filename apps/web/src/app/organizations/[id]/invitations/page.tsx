'use client';

import { useParams } from 'next/navigation';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { UserRole } from '@skillforge/shared-types';
import { AlertCircle, Ban, CheckCircle2, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { OrgShell } from '@/components/shared/org-shell';
import { ApiError } from '@/lib/api-client';
import {
  getOrganization,
  listOrganizationInvitations,
  revokeOrganizationInvitation,
} from '@/services/organizations';

export default function OrganizationInvitationsPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null,
  );

  const orgQuery = useQuery({
    queryKey: ['organization', id],
    queryFn: () => getOrganization(id),
  });

  const invitationsQuery = useQuery({
    queryKey: ['organization-invitations', id],
    queryFn: () => listOrganizationInvitations(id),
  });

  const isAdmin =
    orgQuery.data?.myRole === UserRole.ORGANIZATION_ADMIN ||
    orgQuery.data?.myRole === UserRole.SUPER_ADMIN;

  const revokeMutation = useMutation({
    mutationFn: (invitationId: string) => revokeOrganizationInvitation(id, invitationId),
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Invitation revoked.' });
      void queryClient.invalidateQueries({ queryKey: ['organization-invitations', id] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Failed to revoke invitation.',
      });
    },
  });

  return (
    <OrgShell organizationId={id}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Invitations</h1>
          <p className="mt-1 text-sm text-slate-600">
            Track pending, accepted, expired, and revoked invitations.
          </p>
        </div>

        {feedback && (
          <div
            role="status"
            className={`flex items-start gap-2 rounded-lg border px-4 py-3 text-sm ${
              feedback.type === 'error'
                ? 'border-red-200 bg-red-50 text-red-700'
                : 'border-emerald-200 bg-emerald-50 text-emerald-700'
            }`}
          >
            {feedback.type === 'error' ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          {invitationsQuery.isLoading ? (
            <div className="flex items-center gap-2 p-6 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading invitations...
            </div>
          ) : (invitationsQuery.data ?? []).length === 0 ? (
            <p className="p-6 text-sm text-slate-500">No invitations have been sent yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Email</th>
                    <th className="px-5 py-3">Role</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3">Expires</th>
                    {isAdmin && <th className="px-5 py-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(invitationsQuery.data ?? []).map((inv) => {
                    const isExpired = new Date(inv.expiresAt) <= new Date();
                    const status = inv.acceptedAt
                      ? 'ACCEPTED'
                      : inv.revokedAt
                        ? 'REVOKED'
                        : isExpired
                          ? 'EXPIRED'
                          : 'PENDING';

                    return (
                      <tr key={inv.id}>
                        <td className="px-5 py-3.5 font-medium text-navy-900">{inv.email}</td>
                        <td className="px-5 py-3.5 text-slate-600">
                          {inv.role.replace('_', ' ')}
                        </td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                              status === 'ACCEPTED'
                                ? 'bg-emerald-50 text-emerald-700'
                                : status === 'PENDING'
                                  ? 'bg-brand-50 text-brand-700'
                                  : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {status}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-500">
                          {new Date(inv.expiresAt).toLocaleDateString()}
                        </td>
                        {isAdmin && (
                          <td className="px-5 py-3.5 text-right">
                            {status === 'PENDING' && (
                              <button
                                type="button"
                                onClick={() => revokeMutation.mutate(inv.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                              >
                                <Ban className="h-3.5 w-3.5" />
                                Revoke
                              </button>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </OrgShell>
  );
}

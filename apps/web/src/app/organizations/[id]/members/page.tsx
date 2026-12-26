'use client';

import { useParams } from 'next/navigation';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MembershipStatus, UserRole } from '@skillforge/shared-types';
import { AlertCircle, CheckCircle2, Loader2, Trash2, UserPlus, X } from 'lucide-react';
import { useState } from 'react';
import { OrgShell } from '@/components/shared/org-shell';
import { useAuth } from '@/features/auth/auth-context';
import { ApiError } from '@/lib/api-client';
import {
  createOrganizationInvitation,
  getOrganization,
  listOrganizationMembers,
  removeOrganizationMember,
  updateOrganizationMember,
} from '@/services/organizations';

const ASSIGNABLE_ROLES = [
  UserRole.ORGANIZATION_ADMIN,
  UserRole.RECRUITER,
  UserRole.CANDIDATE,
];

export default function OrganizationMembersPage() {
  const { id } = useParams<{ id: string }>();
  const { user: currentUser } = useAuth();
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null,
  );
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<UserRole>(UserRole.RECRUITER);
  const [devToken, setDevToken] = useState<string | null>(null);

  const orgQuery = useQuery({
    queryKey: ['organization', id],
    queryFn: () => getOrganization(id),
  });

  const membersQuery = useQuery({
    queryKey: ['organization-members', id],
    queryFn: () => listOrganizationMembers(id),
  });

  const isAdmin =
    orgQuery.data?.myRole === UserRole.ORGANIZATION_ADMIN ||
    orgQuery.data?.myRole === UserRole.SUPER_ADMIN;

  const updateMutation = useMutation({
    mutationFn: (vars: {
      memberId: string;
      role?: UserRole;
      status?: MembershipStatus;
    }) => updateOrganizationMember(id, vars.memberId, { role: vars.role, status: vars.status }),
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Member updated successfully.' });
      void queryClient.invalidateQueries({ queryKey: ['organization-members', id] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Failed to update member.',
      });
    },
  });

  const removeMutation = useMutation({
    mutationFn: (memberId: string) => removeOrganizationMember(id, memberId),
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Member removed from organization.' });
      void queryClient.invalidateQueries({ queryKey: ['organization-members', id] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Failed to remove member.',
      });
    },
  });

  const inviteMutation = useMutation({
    mutationFn: () =>
      createOrganizationInvitation(id, { email: inviteEmail.trim(), role: inviteRole }),
    onSuccess: (data) => {
      setFeedback({ type: 'success', text: `Invitation created for ${data.email}.` });
      setDevToken(data.devToken ?? null);
      setInviteEmail('');
      void queryClient.invalidateQueries({ queryKey: ['organization-invitations', id] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Failed to send invitation.',
      });
    },
  });

  return (
    <OrgShell organizationId={id}>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-navy-900">Members</h1>
            <p className="mt-1 text-sm text-slate-600">
              Manage organization roles, suspension status, and access.
            </p>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setDevToken(null);
                setInviteOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800"
            >
              <UserPlus className="h-4 w-4" />
              Invite member
            </button>
          )}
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
          {membersQuery.isLoading ? (
            <div className="flex items-center gap-2 p-6 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading members...
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Member</th>
                    <th className="px-5 py-3">Role</th>
                    <th className="px-5 py-3">Status</th>
                    {isAdmin && <th className="px-5 py-3 text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(membersQuery.data ?? []).map((member) => (
                    <tr key={member.id}>
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-navy-900">
                          {member.user.name || member.user.email}
                        </p>
                        <p className="text-xs text-slate-500">{member.user.email}</p>
                      </td>
                      <td className="px-5 py-3.5">
                        {isAdmin ? (
                          <select
                            aria-label={`Role for ${member.user.email}`}
                            value={member.role}
                            onChange={(e) =>
                              updateMutation.mutate({
                                memberId: member.id,
                                role: e.target.value as UserRole,
                              })
                            }
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
                          >
                            {ASSIGNABLE_ROLES.map((role) => (
                              <option key={role} value={role}>
                                {role.replace('_', ' ')}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                            {member.role.replace('_', ' ')}
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            member.status === MembershipStatus.ACTIVE
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-amber-50 text-amber-700'
                          }`}
                        >
                          {member.status}
                        </span>
                      </td>
                      {isAdmin && (
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                updateMutation.mutate({
                                  memberId: member.id,
                                  status:
                                    member.status === MembershipStatus.ACTIVE
                                      ? MembershipStatus.SUSPENDED
                                      : MembershipStatus.ACTIVE,
                                })
                              }
                              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              {member.status === MembershipStatus.ACTIVE ? 'Suspend' : 'Reactivate'}
                            </button>
                            {(() => {
                              const isSelf = currentUser?.id === member.userId;
                              return (
                                <button
                                  type="button"
                                  disabled={isSelf || removeMutation.isPending}
                                  title={
                                    isSelf
                                      ? 'You cannot delete your own account.'
                                      : `Remove ${member.user.email}`
                                  }
                                  aria-label={
                                    isSelf
                                      ? 'You cannot delete your own account.'
                                      : `Remove ${member.user.email}`
                                  }
                                  onClick={() => {
                                    if (!isSelf) {
                                      removeMutation.mutate(member.id);
                                    }
                                  }}
                                  className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-300 disabled:hover:bg-transparent"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              );
                            })()}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {inviteOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="invite-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 id="invite-dialog-title" className="text-lg font-semibold text-navy-900">
                Invite team member
              </h2>
              <button
                type="button"
                aria-label="Close dialog"
                onClick={() => setInviteOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                inviteMutation.mutate();
              }}
              className="mt-4 space-y-4"
            >
              <div>
                <label
                  htmlFor="invite-email"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Email address
                </label>
                <input
                  id="invite-email"
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="recruiter@company.com"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-600 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="invite-role"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Role
                </label>
                <select
                  id="invite-role"
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as UserRole)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-brand-600 focus:outline-none"
                >
                  {ASSIGNABLE_ROLES.map((role) => (
                    <option key={role} value={role}>
                      {role.replace('_', ' ')}
                    </option>
                  ))}
                </select>
              </div>

              {devToken && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                  <p className="font-semibold">Development mail adapter token:</p>
                  <code className="mt-1 block break-all rounded bg-white px-2 py-1 text-[11px]">
                    {devToken}
                  </code>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setInviteOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={inviteMutation.isPending}
                  className="inline-flex items-center gap-2 rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60"
                >
                  {inviteMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                  Send invitation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </OrgShell>
  );
}

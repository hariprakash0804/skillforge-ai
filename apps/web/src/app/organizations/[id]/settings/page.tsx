'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { UserRole } from '@skillforge/shared-types';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { OrgShell } from '@/components/shared/org-shell';
import { ApiError } from '@/lib/api-client';
import {
  archiveOrganization,
  getOrganization,
  updateOrganization,
} from '@/services/organizations';

export default function OrganizationSettingsPage({
  params,
}: {
  params: { id: string };
}) {
  const { id } = params;
  const router = useRouter();
  const queryClient = useQueryClient();

  const orgQuery = useQuery({
    queryKey: ['organization', id],
    queryFn: () => getOrganization(id),
  });

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [website, setWebsite] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null,
  );

  useEffect(() => {
    if (orgQuery.data) {
      setName(orgQuery.data.name);
      setSlug(orgQuery.data.slug);
      setDescription(orgQuery.data.description ?? '');
      setWebsite(orgQuery.data.website ?? '');
    }
  }, [orgQuery.data]);

  const isAdmin =
    orgQuery.data?.myRole === UserRole.ORGANIZATION_ADMIN ||
    orgQuery.data?.myRole === UserRole.SUPER_ADMIN;

  const saveMutation = useMutation({
    mutationFn: () =>
      updateOrganization(id, {
        name: name.trim(),
        slug: slug.trim().toLowerCase(),
        description: description.trim() || undefined,
        website: website.trim() || undefined,
      }),
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Organization profile updated.' });
      void queryClient.invalidateQueries({ queryKey: ['organization', id] });
      void queryClient.invalidateQueries({ queryKey: ['organizations'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Failed to update organization.',
      });
    },
  });

  const archiveMutation = useMutation({
    mutationFn: () => archiveOrganization(id),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['organizations'] });
      router.push('/organizations');
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof ApiError ? err.message : 'Failed to archive organization.',
      });
    },
  });

  return (
    <OrgShell organizationId={id}>
      <div className="max-w-2xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Settings</h1>
          <p className="mt-1 text-sm text-slate-600">
            Update organization profile details or archive the workspace.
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

        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <div>
            <label htmlFor="org-name" className="mb-1.5 block text-sm font-medium text-slate-700">
              Organization name
            </label>
            <input
              id="org-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={!isAdmin}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm disabled:bg-slate-50"
            />
          </div>

          <div>
            <label htmlFor="org-slug" className="mb-1.5 block text-sm font-medium text-slate-700">
              Slug
            </label>
            <input
              id="org-slug"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              disabled={!isAdmin}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm disabled:bg-slate-50"
            />
          </div>

          <div>
            <label htmlFor="org-desc" className="mb-1.5 block text-sm font-medium text-slate-700">
              Description
            </label>
            <textarea
              id="org-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={!isAdmin}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm disabled:bg-slate-50"
            />
          </div>

          <div>
            <label
              htmlFor="org-website"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Website
            </label>
            <input
              id="org-website"
              type="url"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              disabled={!isAdmin}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm disabled:bg-slate-50"
            />
          </div>

          {isAdmin && (
            <button
              type="submit"
              disabled={saveMutation.isPending}
              className="inline-flex items-center gap-2 rounded-lg bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60"
            >
              {saveMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Save changes
            </button>
          )}
        </form>

        {isAdmin && (
          <div className="rounded-xl border border-red-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-semibold text-red-700">Archive organization</h2>
            <p className="mt-1 text-sm text-slate-600">
              Soft-deletes this workspace so it is no longer active. Business records and audit logs
              are preserved.
            </p>
            <button
              type="button"
              onClick={() => archiveMutation.mutate()}
              disabled={archiveMutation.isPending}
              className="mt-4 inline-flex items-center gap-2 rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-100 disabled:opacity-60"
            >
              {archiveMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Archive workspace
            </button>
          </div>
        )}
      </div>
    </OrgShell>
  );
}

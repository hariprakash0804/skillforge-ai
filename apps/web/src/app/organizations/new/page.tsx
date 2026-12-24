'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { AlertCircle, ArrowLeft, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { ProtectedRoute } from '@/components/shared/protected-route';
import { ApiError } from '@/lib/api-client';
import { createOrganization } from '@/services/organizations';

const createOrgSchema = z.object({
  name: z.string().trim().min(2, 'Organization name must be at least 2 characters').max(100),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, 'Slug must be at least 2 characters')
    .max(80)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers, and hyphens only'),
  description: z.string().max(500).optional(),
  website: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || /^https?:\/\/.+/.test(v), 'Enter a valid http(s) URL'),
});

type CreateOrgFormValues = z.infer<typeof createOrgSchema>;

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export default function NewOrganizationPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<CreateOrgFormValues>({
    resolver: zodResolver(createOrgSchema),
  });

  const onSubmit = async (values: CreateOrgFormValues) => {
    setServerError(null);
    try {
      const org = await createOrganization({
        name: values.name,
        slug: values.slug,
        description: values.description || undefined,
        website: values.website || undefined,
      });
      await queryClient.invalidateQueries({ queryKey: ['organizations'] });
      router.push(`/organizations/${org.id}`);
    } catch (error) {
      setServerError(
        error instanceof ApiError ? error.message : 'Unable to create organization.',
      );
    }
  };

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-slate-50 px-6 py-12">
        <div className="mx-auto max-w-xl">
          <Link
            href="/organizations"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-navy-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to organizations
          </Link>

          <div className="mt-6 rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
            <h1 className="text-2xl font-bold text-navy-900">Create organization</h1>
            <p className="mt-1.5 text-sm text-slate-600">
              You will automatically be assigned as the organization administrator.
            </p>

            <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 space-y-4">
              {serverError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{serverError}</span>
                </div>
              )}

              <div>
                <label htmlFor="name" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Organization name
                </label>
                <input
                  id="name"
                  type="text"
                  placeholder="Acme Engineering"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                  {...register('name', {
                    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
                      setValue('slug', slugify(e.target.value), { shouldValidate: true });
                    },
                  })}
                />
                {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name.message}</p>}
              </div>

              <div>
                <label htmlFor="slug" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Workspace slug
                </label>
                <input
                  id="slug"
                  type="text"
                  placeholder="acme-engineering"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                  {...register('slug')}
                />
                {errors.slug && <p className="mt-1 text-xs text-red-600">{errors.slug.message}</p>}
              </div>

              <div>
                <label
                  htmlFor="description"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Description <span className="text-slate-400">(optional)</span>
                </label>
                <textarea
                  id="description"
                  rows={3}
                  placeholder="Technical assessment workspace for engineering hiring."
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                  {...register('description')}
                />
              </div>

              <div>
                <label
                  htmlFor="website"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Website <span className="text-slate-400">(optional)</span>
                </label>
                <input
                  id="website"
                  type="url"
                  placeholder="https://acme.example.com"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                  {...register('website')}
                />
                {errors.website && (
                  <p className="mt-1 text-xs text-red-600">{errors.website.message}</p>
                )}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60"
              >
                {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {isSubmitting ? 'Creating...' : 'Create organization'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </ProtectedRoute>
  );
}

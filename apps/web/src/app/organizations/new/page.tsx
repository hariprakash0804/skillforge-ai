'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { AuthHeaderActions } from '@/components/shared/auth-header-actions';
import { ProtectedRoute } from '@/components/shared/protected-route';
import { Button } from '@/components/ui/button';
import { ErrorBanner } from '@/components/ui/empty-state';
import { FieldError, Input, Label, Textarea } from '@/components/ui/input';
import { SkillForgeLogo } from '@/components/ui/logo';
import { MotionPage } from '@/components/ui/motion';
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
      setServerError(error instanceof ApiError ? error.message : 'Unable to create organization.');
    }
  };

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-sf-bg text-sf-text">
        <header className="sf-glass-strong sticky top-0 z-30 border-b border-sf-border">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-3.5 sm:px-6 lg:px-8">
            <SkillForgeLogo subtitle="New Workspace" />
            <AuthHeaderActions />
          </div>
        </header>

        <main className="mx-auto max-w-xl px-5 py-12">
          <MotionPage>
            <Link
              href="/organizations"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-sf-muted transition hover:text-sf-text"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to organizations
            </Link>

            <div className="sf-glass mt-6 rounded-2xl border border-sf-border-strong p-7 shadow-sf-elevated sm:p-8">
              <h1 className="text-2xl font-bold tracking-tight text-sf-text">Create organization</h1>
              <p className="mt-1.5 text-sm text-sf-muted">
                You will automatically be assigned as the organization administrator.
              </p>

              <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 space-y-4">
                {serverError && <ErrorBanner message={serverError} />}

                <div>
                  <Label htmlFor="name">Organization name</Label>
                  <Input
                    id="name"
                    type="text"
                    placeholder="Acme Engineering"
                    hasError={Boolean(errors.name)}
                    {...register('name', {
                      onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
                        setValue('slug', slugify(e.target.value), { shouldValidate: true });
                      },
                    })}
                  />
                  <FieldError message={errors.name?.message} />
                </div>

                <div>
                  <Label htmlFor="slug">Workspace slug</Label>
                  <Input
                    id="slug"
                    type="text"
                    placeholder="acme-engineering"
                    hasError={Boolean(errors.slug)}
                    {...register('slug')}
                  />
                  <FieldError message={errors.slug?.message} />
                </div>

                <div>
                  <Label htmlFor="description">
                    Description <span className="font-normal text-sf-subtle">(optional)</span>
                  </Label>
                  <Textarea
                    id="description"
                    rows={3}
                    placeholder="Technical assessment workspace for engineering hiring."
                    {...register('description')}
                  />
                </div>

                <div>
                  <Label htmlFor="website">
                    Website <span className="font-normal text-sf-subtle">(optional)</span>
                  </Label>
                  <Input
                    id="website"
                    type="url"
                    placeholder="https://acme.example.com"
                    hasError={Boolean(errors.website)}
                    {...register('website')}
                  />
                  <FieldError message={errors.website?.message} />
                </div>

                <Button type="submit" size="lg" loading={isSubmitting} className="w-full">
                  {isSubmitting ? 'Creating...' : 'Create organization'}
                </Button>
              </form>
            </div>
          </MotionPage>
        </main>
      </div>
    </ProtectedRoute>
  );
}

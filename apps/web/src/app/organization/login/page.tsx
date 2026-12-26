'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { UserRole } from '@skillforge/shared-types';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { AuthShell } from '@/components/shared/auth-shell';
import { PasswordInput } from '@/components/shared/password-input';
import { useAuth } from '@/features/auth/auth-context';
import { ApiError } from '@/lib/api-client';

const orgLoginSchema = z.object({
  email: z.string().trim().email('Enter a valid work email address'),
  password: z.string().min(1, 'Password is required'),
});

type OrgLoginFormValues = z.infer<typeof orgLoginSchema>;

export default function OrganizationLoginPage() {
  const { loginOrganization } = useAuth();
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<OrgLoginFormValues>({
    resolver: zodResolver(orgLoginSchema),
  });

  const onSubmit = async (values: OrgLoginFormValues) => {
    setServerError(null);
    setSuccessMessage(null);
    try {
      const result = await loginOrganization(values);
      setSuccessMessage('Signed in successfully. Redirecting...');
      if (result.user.role === UserRole.SUPER_ADMIN && !result.organizationId) {
        router.push('/admin/dashboard');
      } else if (result.organizationId) {
        router.push(`/organizations/${result.organizationId}`);
      } else {
        router.push('/organizations');
      }
    } catch (error) {
      setServerError(
        error instanceof ApiError
          ? error.message
          : 'Unable to sign in right now. Please try again.',
      );
    }
  };

  return (
    <AuthShell
      variant="organization"
      title="Organization Sign In"
      subtitle="Sign in with your organization member account to manage assessments, teams, and evaluations."
      footer={
        <div className="space-y-1.5">
          <p>
            Need to register an organization?{' '}
            <Link
              href="/organization/register"
              className="font-semibold text-brand-600 hover:text-brand-700"
            >
              Register organization
            </Link>
          </p>
          <p>
            Are you a candidate?{' '}
            <Link href="/login" className="font-semibold text-navy-900 hover:underline">
              Candidate sign in
            </Link>
          </p>
        </div>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {serverError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{serverError}</span>
          </div>
        )}

        {successMessage && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-700"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        <div>
          <label htmlFor="org-email" className="mb-1.5 block text-sm font-medium text-slate-700">
            Work email
          </label>
          <input
            id="org-email"
            type="email"
            autoComplete="email"
            placeholder="you@company.com"
            aria-invalid={Boolean(errors.email)}
            className={`w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
              errors.email
                ? 'border-red-300 focus:border-red-500 focus:ring-red-200'
                : 'border-slate-300 focus:border-brand-600 focus:ring-brand-600/20'
            }`}
            {...register('email')}
          />
          {errors.email && (
            <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>
          )}
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label
              htmlFor="org-password"
              className="block text-sm font-medium text-slate-700"
            >
              Password
            </label>
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-brand-600 hover:text-brand-700"
            >
              Forgot password?
            </Link>
          </div>
          <PasswordInput
            id="org-password"
            autoComplete="current-password"
            placeholder="Enter your password"
            hasError={Boolean(errors.password)}
            aria-invalid={Boolean(errors.password)}
            {...register('password')}
          />
          {errors.password && (
            <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {isSubmitting ? 'Signing in...' : 'Sign in to organization'}
        </button>
      </form>
    </AuthShell>
  );
}

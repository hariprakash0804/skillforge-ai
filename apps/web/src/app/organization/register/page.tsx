'use client';

import { zodResolver } from '@hookform/resolvers/zod';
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

const orgRegisterSchema = z
  .object({
    organizationName: z
      .string()
      .trim()
      .min(2, 'Organization name must be at least 2 characters')
      .max(120, 'Organization name is too long'),
    name: z
      .string()
      .trim()
      .min(2, 'Administrator name must be at least 2 characters')
      .max(100),
    email: z.string().trim().email('Enter a valid work email address'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(
        /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/,
        'Must include uppercase, lowercase, number, and special character',
      ),
    confirmPassword: z.string().min(1, 'Please confirm your password'),
    acceptTerms: z.boolean().refine((val) => val === true, {
      message: 'You must accept the terms and conditions',
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type OrgRegisterFormValues = z.infer<typeof orgRegisterSchema>;

export default function OrganizationRegisterPage() {
  const { registerOrganization } = useAuth();
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<OrgRegisterFormValues>({
    resolver: zodResolver(orgRegisterSchema),
    defaultValues: {
      acceptTerms: false,
    },
  });

  const onSubmit = async (values: OrgRegisterFormValues) => {
    setServerError(null);
    setSuccessMessage(null);
    try {
      const result = await registerOrganization({
        organizationName: values.organizationName,
        name: values.name,
        email: values.email,
        password: values.password,
        acceptTerms: values.acceptTerms,
      });
      setSuccessMessage('Organization created successfully. Redirecting...');
      router.push(`/organizations/${result.organization.id}`);
    } catch (error) {
      setServerError(
        error instanceof ApiError
          ? error.message
          : 'Unable to register organization right now. Please try again.',
      );
    }
  };

  return (
    <AuthShell
      variant="organization"
      title="Register Your Organization"
      subtitle="Create a workspace and administrator account to start running technical assessments."
      footer={
        <div className="space-y-1.5">
          <p>
            Already have an organization account?{' '}
            <Link
              href="/organization/login"
              className="font-semibold text-brand-600 hover:text-brand-700"
            >
              Organization sign in
            </Link>
          </p>
          <p>
            Taking an assessment as a candidate?{' '}
            <Link href="/register" className="font-semibold text-navy-900 hover:underline">
              Candidate registration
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
          <label
            htmlFor="organizationName"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Organization name
          </label>
          <input
            id="organizationName"
            type="text"
            autoComplete="organization"
            placeholder="Acme Engineering"
            aria-invalid={Boolean(errors.organizationName)}
            className={`w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
              errors.organizationName
                ? 'border-red-300 focus:border-red-500 focus:ring-red-200'
                : 'border-slate-300 focus:border-brand-600 focus:ring-brand-600/20'
            }`}
            {...register('organizationName')}
          />
          {errors.organizationName && (
            <p className="mt-1 text-xs text-red-600">{errors.organizationName.message}</p>
          )}
        </div>

        <div>
          <label htmlFor="adminName" className="mb-1.5 block text-sm font-medium text-slate-700">
            Administrator full name
          </label>
          <input
            id="adminName"
            type="text"
            autoComplete="name"
            placeholder="Alex Morgan"
            aria-invalid={Boolean(errors.name)}
            className={`w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
              errors.name
                ? 'border-red-300 focus:border-red-500 focus:ring-red-200'
                : 'border-slate-300 focus:border-brand-600 focus:ring-brand-600/20'
            }`}
            {...register('name')}
          />
          {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name.message}</p>}
        </div>

        <div>
          <label htmlFor="workEmail" className="mb-1.5 block text-sm font-medium text-slate-700">
            Work email
          </label>
          <input
            id="workEmail"
            type="email"
            autoComplete="email"
            placeholder="alex@company.com"
            aria-invalid={Boolean(errors.email)}
            className={`w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
              errors.email
                ? 'border-red-300 focus:border-red-500 focus:ring-red-200'
                : 'border-slate-300 focus:border-brand-600 focus:ring-brand-600/20'
            }`}
            {...register('email')}
          />
          {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
        </div>

        <div>
          <label htmlFor="orgPassword" className="mb-1.5 block text-sm font-medium text-slate-700">
            Password
          </label>
          <PasswordInput
            id="orgPassword"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            hasError={Boolean(errors.password)}
            aria-invalid={Boolean(errors.password)}
            {...register('password')}
          />
          {errors.password ? (
            <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>
          ) : (
            <p className="mt-1 text-xs text-slate-500">
              Use uppercase, lowercase, a number, and a special character.
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="orgConfirmPassword"
            className="mb-1.5 block text-sm font-medium text-slate-700"
          >
            Confirm password
          </label>
          <PasswordInput
            id="orgConfirmPassword"
            autoComplete="new-password"
            placeholder="Re-enter your password"
            hasError={Boolean(errors.confirmPassword)}
            aria-invalid={Boolean(errors.confirmPassword)}
            {...register('confirmPassword')}
          />
          {errors.confirmPassword && (
            <p className="mt-1 text-xs text-red-600">{errors.confirmPassword.message}</p>
          )}
        </div>

        <div>
          <label className="flex items-start gap-2.5 text-sm text-slate-600">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-600"
              {...register('acceptTerms')}
            />
            <span>
              I agree to the terms and conditions for creating and managing an organization
              workspace on SkillForge AI.
            </span>
          </label>
          {errors.acceptTerms && (
            <p className="mt-1 text-xs text-red-600">{errors.acceptTerms.message}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {isSubmitting ? 'Creating organization...' : 'Create organization account'}
        </button>
      </form>
    </AuthShell>
  );
}

'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { AuthShell } from '@/components/shared/auth-shell';
import { PasswordInput } from '@/components/shared/password-input';
import { ApiError } from '@/lib/api-client';
import { resetPasswordRequest } from '@/services/auth';

const PASSWORD_COMPLEXITY_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).+$/;

const resetPasswordSchema = z
  .object({
    token: z.string().trim().min(20, 'Enter a valid password reset token').max(256),
    newPassword: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128, 'Password must be at most 128 characters')
      .regex(
        PASSWORD_COMPLEXITY_REGEX,
        'Include uppercase, lowercase, a number, and a special character',
      ),
    confirmPassword: z.string().min(1, 'Confirm your new password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });

type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const initialToken = searchParams.get('token') ?? '';
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {
      token: initialToken,
      newPassword: '',
      confirmPassword: '',
    },
  });

  const onSubmit = async (values: ResetPasswordFormValues) => {
    setServerError(null);
    setSuccessMessage(null);
    try {
      const response = await resetPasswordRequest(values.token, values.newPassword);
      setSuccessMessage(
        response.message || 'Your password has been reset. Please sign in with your new password.',
      );
    } catch (error) {
      setServerError(
        error instanceof ApiError
          ? error.message
          : 'Unable to reset password right now. Request a new link and try again.',
      );
    }
  };

  return (
    <AuthShell
      variant="default"
      title="Reset your password"
      subtitle="Choose a strong new password. All existing sessions will be signed out after reset."
      footer={
        <div className="space-y-1.5">
          <p>
            <Link href="/login" className="font-semibold text-[#A78BFA] hover:underline">
              Back to sign in
            </Link>
          </p>
          <p className="text-xs text-sf-muted">
            Link expired?{' '}
            <Link href="/forgot-password" className="font-medium text-sf-text hover:underline">
              Request a new reset link
            </Link>
          </p>
        </div>
      }
    >
      {successMessage ? (
        <div className="space-y-4">
          <div
            role="status"
            className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-3 text-sm text-emerald-400"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{successMessage}</span>
          </div>
          <Link
            href="/login"
            className="sf-accent-btn inline-flex h-11 w-full items-center justify-center rounded-xl px-4 text-sm font-semibold"
          >
            Continue to sign in
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          {serverError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-400"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{serverError}</span>
            </div>
          )}

          {!initialToken && (
            <div>
              <label htmlFor="token" className="mb-1.5 block text-sm font-medium text-sf-text">
                Reset token
              </label>
              <input
                id="token"
                type="text"
                autoComplete="one-time-code"
                placeholder="Paste the token from your reset email"
                aria-invalid={Boolean(errors.token)}
                className={`w-full rounded-xl border bg-[var(--sf-input)] px-3.5 py-2.5 text-sm text-sf-text placeholder:text-sf-subtle transition focus:outline-none focus:ring-2 ${
                  errors.token
                    ? 'border-red-500/60 focus:border-red-500 focus:ring-red-500/20'
                    : 'border-sf-border-strong focus:border-[#7C5CFF] focus:ring-[#7C5CFF]/25'
                }`}
                {...register('token')}
              />
              {errors.token && (
                <p className="mt-1.5 text-xs text-red-400">{errors.token.message}</p>
              )}
            </div>
          )}

          <div>
            <label htmlFor="newPassword" className="mb-1.5 block text-sm font-medium text-sf-text">
              New password
            </label>
            <PasswordInput
              id="newPassword"
              autoComplete="new-password"
              placeholder="At least 8 characters"
              hasError={Boolean(errors.newPassword)}
              aria-invalid={Boolean(errors.newPassword)}
              {...register('newPassword')}
            />
            {errors.newPassword && (
              <p className="mt-1.5 text-xs text-red-400">{errors.newPassword.message}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="confirmPassword"
              className="mb-1.5 block text-sm font-medium text-sf-text"
            >
              Confirm new password
            </label>
            <PasswordInput
              id="confirmPassword"
              autoComplete="new-password"
              placeholder="Repeat your new password"
              hasError={Boolean(errors.confirmPassword)}
              aria-invalid={Boolean(errors.confirmPassword)}
              {...register('confirmPassword')}
            />
            {errors.confirmPassword && (
              <p className="mt-1.5 text-xs text-red-400">{errors.confirmPassword.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="sf-accent-btn inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {isSubmitting ? 'Resetting password...' : 'Reset password'}
          </button>
        </form>
      )}
    </AuthShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <AuthShell variant="default" title="Reset your password" subtitle="Loading...">
          <div className="flex justify-center py-6">
            <Loader2 className="h-5 w-5 animate-spin text-[#A78BFA]" />
          </div>
        </AuthShell>
      }
    >
      <ResetPasswordContent />
    </Suspense>
  );
}

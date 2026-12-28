'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { AuthShell } from '@/components/shared/auth-shell';
import { ApiError } from '@/lib/api-client';
import { forgotPasswordRequest } from '@/services/auth';

const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
});

type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;

function ForgotPasswordContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const legacyToken = searchParams.get('token');
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (legacyToken) {
      router.replace(`/reset-password?token=${encodeURIComponent(legacyToken)}`);
    }
  }, [legacyToken, router]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
  });

  const onSubmit = async (values: ForgotPasswordFormValues) => {
    setServerError(null);
    setSuccessMessage(null);
    try {
      const response = await forgotPasswordRequest(values.email);
      setSuccessMessage(response.message);
    } catch (error) {
      setServerError(
        error instanceof ApiError
          ? error.message
          : 'Unable to process your request right now. Please try again.',
      );
    }
  };

  return (
    <AuthShell
      variant="default"
      title="Forgot your password?"
      subtitle="Enter your account email and we will send a single-use reset link if an account exists."
      footer={
        <div className="space-y-1.5">
          <p>
            <Link href="/login" className="font-semibold text-[#A78BFA] hover:underline">
              Back to sign in
            </Link>
          </p>
          <p className="text-xs text-sf-muted">
            Already have a reset token?{' '}
            <Link href="/reset-password" className="font-medium text-sf-text hover:underline">
              Reset password
            </Link>
          </p>
        </div>
      }
    >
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

        {successMessage && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-sm text-emerald-400"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{successMessage}</span>
          </div>
        )}

        <div>
          <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-sf-text">
            Email address
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            aria-invalid={Boolean(errors.email)}
            className={`w-full rounded-xl border bg-[var(--sf-input)] px-3.5 py-2.5 text-sm text-sf-text placeholder:text-sf-subtle transition focus:outline-none focus:ring-2 ${
              errors.email
                ? 'border-red-500/60 focus:border-red-500 focus:ring-red-500/20'
                : 'border-sf-border-strong focus:border-[#7C5CFF] focus:ring-[#7C5CFF]/25'
            }`}
            {...register('email')}
          />
          {errors.email && <p className="mt-1.5 text-xs text-red-400">{errors.email.message}</p>}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="sf-accent-btn inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {isSubmitting ? 'Submitting...' : 'Send reset instructions'}
        </button>
      </form>
    </AuthShell>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense
      fallback={
        <AuthShell variant="default" title="Forgot your password?" subtitle="Loading...">
          <div className="flex justify-center py-6">
            <Loader2 className="h-5 w-5 animate-spin text-[#A78BFA]" />
          </div>
        </AuthShell>
      }
    >
      <ForgotPasswordContent />
    </Suspense>
  );
}

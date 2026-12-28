'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, CheckCircle2, Loader2, MailCheck } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { AuthShell } from '@/components/shared/auth-shell';
import { ApiError } from '@/lib/api-client';
import { resendVerificationRequest, verifyEmailRequest } from '@/services/auth';

const resendSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
});

type ResendFormValues = z.infer<typeof resendSchema>;

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get('token') ?? searchParams.get('verifyToken') ?? '';
  const attemptedRef = useRef(false);

  const [verifyState, setVerifyState] = useState<'idle' | 'verifying' | 'success' | 'error'>(
    token ? 'verifying' : 'idle',
  );
  const [verifyMessage, setVerifyMessage] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);
  const [resendSuccess, setResendSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!token || attemptedRef.current) return;
    // Guard against double-invoking single-use verification tokens in React StrictMode.
    attemptedRef.current = true;

    let active = true;
    verifyEmailRequest(token)
      .then((res) => {
        if (!active) return;
        setVerifyState('success');
        setVerifyMessage(res.message || 'Your email address has been verified.');
      })
      .catch((error) => {
        if (!active) return;
        setVerifyState('error');
        setVerifyMessage(
          error instanceof ApiError
            ? error.message
            : 'This verification link is invalid or expired. Request a new one below.',
        );
      });

    return () => {
      active = false;
    };
  }, [token]);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResendFormValues>({
    resolver: zodResolver(resendSchema),
  });

  const onResend = async (values: ResendFormValues) => {
    setResendError(null);
    setResendSuccess(null);
    try {
      const response = await resendVerificationRequest(values.email);
      setResendSuccess(response.message);
    } catch (error) {
      setResendError(
        error instanceof ApiError
          ? error.message
          : 'Unable to send a verification link right now. Please try again.',
      );
    }
  };

  return (
    <AuthShell
      variant="default"
      title="Email verification"
      subtitle="Confirm your email address to keep your SkillForge AI account secure."
      footer={
        <Link href="/login" className="font-semibold text-[#A78BFA] hover:underline">
          Back to sign in
        </Link>
      }
    >
      <div className="space-y-5">
        {verifyState === 'verifying' && (
          <div
            role="status"
            className="flex items-center gap-3 rounded-xl border border-sf-border-strong bg-[var(--sf-surface-elevated)] px-4 py-3 text-sm text-sf-text"
          >
            <Loader2 className="h-4 w-4 animate-spin text-[#A78BFA]" />
            <span>Verifying your email address...</span>
          </div>
        )}

        {verifyState === 'success' && (
          <div className="space-y-4">
            <div
              role="status"
              className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-3 text-sm text-emerald-400"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{verifyMessage}</span>
            </div>
            <Link
              href="/login"
              className="sf-accent-btn inline-flex h-11 w-full items-center justify-center rounded-xl px-4 text-sm font-semibold"
            >
              Continue to sign in
            </Link>
          </div>
        )}

        {verifyState === 'error' && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-3 text-sm text-red-400"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{verifyMessage}</span>
          </div>
        )}

        {verifyState !== 'success' && (
          <form onSubmit={handleSubmit(onResend)} noValidate className="space-y-4">
            <div className="flex items-center gap-2 text-xs text-sf-muted">
              <MailCheck className="h-4 w-4 shrink-0 text-[#A78BFA]" />
              <span>Need a new verification link? Enter your account email below.</span>
            </div>

            {resendError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-400"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{resendError}</span>
              </div>
            )}

            {resendSuccess && (
              <div
                role="status"
                className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-sm text-emerald-400"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{resendSuccess}</span>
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
              {errors.email && (
                <p className="mt-1.5 text-xs text-red-400">{errors.email.message}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="sf-accent-btn inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {isSubmitting ? 'Sending...' : 'Resend verification email'}
            </button>
          </form>
        )}
      </div>
    </AuthShell>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <AuthShell variant="default" title="Email verification" subtitle="Loading...">
          <div className="flex justify-center py-6">
            <Loader2 className="h-5 w-5 animate-spin text-[#A78BFA]" />
          </div>
        </AuthShell>
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}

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

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    setSuccessMessage(null);
    try {
      await login(values);
      setSuccessMessage('Signed in successfully. Redirecting...');
      router.push('/');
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
      variant="candidate"
      title="Sign in to SkillForge AI"
      subtitle="Enter your credentials to access your workspace."
      footer={
        <div className="space-y-1.5">
          <p>
            Don&apos;t have an account?{' '}
            <Link href="/register" className="font-semibold text-[#A78BFA] hover:underline">
              Create one
            </Link>
          </p>
          <p>
            Signing in for a company?{' '}
            <Link
              href="/organization/login"
              className="font-semibold text-sf-text hover:underline"
            >
              Organization Login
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
            placeholder="you@company.com"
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

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label htmlFor="password" className="block text-sm font-medium text-sf-text">
              Password
            </label>
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-[#A78BFA] hover:underline"
            >
              Forgot password?
            </Link>
          </div>
          <PasswordInput
            id="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            hasError={Boolean(errors.password)}
            aria-invalid={Boolean(errors.password)}
            {...register('password')}
          />
          {errors.password && (
            <p className="mt-1.5 text-xs text-red-400">{errors.password.message}</p>
          )}
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="sf-accent-btn inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {isSubmitting ? 'Signing in...' : 'Sign in'}
        </button>
      </form>
    </AuthShell>
  );
}

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ResetPasswordPage from '../reset-password/page';
import VerifyEmailPage from '../verify-email/page';

let currentParams = new URLSearchParams();
const mockResetPassword = vi.fn();
const mockVerifyEmail = vi.fn();
const mockResendVerification = vi.fn();

vi.mock('next/navigation', () => ({
  useSearchParams: () => currentParams,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

vi.mock('@/services/auth', () => ({
  resetPasswordRequest: (...args: unknown[]) => mockResetPassword(...args),
  verifyEmailRequest: (...args: unknown[]) => mockVerifyEmail(...args),
  resendVerificationRequest: (...args: unknown[]) => mockResendVerification(...args),
}));

describe('Auth Action Pages (Stage 16.1)', () => {
  beforeEach(() => {
    currentParams = new URLSearchParams();
    mockResetPassword.mockReset();
    mockVerifyEmail.mockReset();
    mockResendVerification.mockReset();
  });

  it('validates password complexity and matching confirmation on /reset-password', async () => {
    currentParams = new URLSearchParams('token=abcdefghijklmnopqrstuvwx');
    const user = userEvent.setup();
    render(<ResetPasswordPage />);

    await user.type(screen.getByLabelText(/^new password$/i), 'weak');
    await user.type(screen.getByLabelText(/confirm new password/i), 'different');
    await user.click(screen.getByRole('button', { name: /reset password/i }));

    expect(await screen.findByText(/at least 8 characters/i)).toBeInTheDocument();
    expect(await screen.findByText(/passwords do not match/i)).toBeInTheDocument();
    expect(mockResetPassword).not.toHaveBeenCalled();
  });

  it('submits token and strong password on /reset-password and links to /login', async () => {
    currentParams = new URLSearchParams('token=abcdefghijklmnopqrstuvwx');
    mockResetPassword.mockResolvedValue({ message: 'Password reset complete.' });
    const user = userEvent.setup();
    render(<ResetPasswordPage />);

    await user.type(screen.getByLabelText(/^new password$/i), 'Str0ng!Pass9');
    await user.type(screen.getByLabelText(/confirm new password/i), 'Str0ng!Pass9');
    await user.click(screen.getByRole('button', { name: /reset password/i }));

    expect(mockResetPassword).toHaveBeenCalledWith('abcdefghijklmnopqrstuvwx', 'Str0ng!Pass9');
    expect(await screen.findByText(/password reset complete/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /continue to sign in/i })).toHaveAttribute(
      'href',
      '/login',
    );
  });

  it('auto-verifies a single-use token on /verify-email once', async () => {
    currentParams = new URLSearchParams('token=verifytoken1234567890abcd');
    mockVerifyEmail.mockResolvedValue({ message: 'Email verified successfully.' });
    render(<VerifyEmailPage />);

    await waitFor(() => {
      expect(mockVerifyEmail).toHaveBeenCalledTimes(1);
    });
    expect(mockVerifyEmail).toHaveBeenCalledWith('verifytoken1234567890abcd');
    expect(await screen.findByText(/email verified successfully/i)).toBeInTheDocument();
  });

  it('allows resending a verification email when no token is provided', async () => {
    mockResendVerification.mockResolvedValue({
      message: 'If the account exists, a verification link has been sent.',
    });
    const user = userEvent.setup();
    render(<VerifyEmailPage />);

    await user.type(screen.getByLabelText(/email address/i), 'candidate@example.test');
    await user.click(screen.getByRole('button', { name: /resend verification email/i }));

    expect(mockResendVerification).toHaveBeenCalledWith('candidate@example.test');
    expect(await screen.findByText(/verification link has been sent/i)).toBeInTheDocument();
  });
});

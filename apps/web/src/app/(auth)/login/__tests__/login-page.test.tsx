import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import LoginPage from '../page';

const pushMock = vi.fn();
const loginMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, replace: vi.fn() }),
}));

vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({
    login: loginMock,
    user: null,
    isLoading: false,
    isAuthenticated: false,
  }),
}));

describe('LoginPage', () => {
  beforeEach(() => {
    pushMock.mockClear();
    loginMock.mockClear();
  });

  it('shows validation errors for invalid email and empty password', async () => {
    const user = userEvent.setup();
    render(<LoginPage />);

    await user.type(screen.getByLabelText('Email address'), 'bad-email');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(await screen.findByText(/valid email/i)).toBeInTheDocument();
    expect(await screen.findByText(/password is required/i)).toBeInTheDocument();
    expect(loginMock).not.toHaveBeenCalled();
  });

  it('submits valid credentials and redirects home', async () => {
    loginMock.mockResolvedValueOnce({ id: 'u1' });
    const user = userEvent.setup();
    render(<LoginPage />);

    await user.type(screen.getByLabelText('Email address'), 'priya@example.com');
    await user.type(screen.getByLabelText('Password'), 'StrongP@ss123');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => {
      expect(loginMock).toHaveBeenCalledWith({
        email: 'priya@example.com',
        password: 'StrongP@ss123',
      });
      expect(pushMock).toHaveBeenCalledWith('/');
    });
  });
});

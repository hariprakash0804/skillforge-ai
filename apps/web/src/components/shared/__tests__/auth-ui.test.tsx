import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { UserRole } from '@skillforge/shared-types';
import { describe, expect, it, vi } from 'vitest';
import { PasswordInput } from '../password-input';
import { ProtectedRoute } from '../protected-route';

const replaceMock = vi.fn();
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: replaceMock, push: vi.fn() }),
}));

let mockAuthState = {
  user: null as { id: string; email: string; role: UserRole; name: string } | null,
  isLoading: false,
  isAuthenticated: false,
  logout: vi.fn(),
};

vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => mockAuthState,
}));

describe('Auth & RBAC shared components', () => {
  it('toggles password visibility with accessible labels', async () => {
    const user = userEvent.setup();
    render(<PasswordInput id="pw" placeholder="Enter password" />);

    const input = screen.getByPlaceholderText('Enter password');
    expect(input).toHaveAttribute('type', 'password');

    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(input).toHaveAttribute('type', 'text');

    await user.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(input).toHaveAttribute('type', 'password');
  });

  it('redirects unauthenticated users to /login', () => {
    replaceMock.mockClear();
    mockAuthState = {
      user: null,
      isLoading: false,
      isAuthenticated: false,
      logout: vi.fn(),
    };

    render(
      <ProtectedRoute>
        <div>Secret Content</div>
      </ProtectedRoute>,
    );

    expect(screen.queryByText('Secret Content')).not.toBeInTheDocument();
    expect(replaceMock).toHaveBeenCalledWith('/login');
  });

  it('redirects unauthorized role to /unauthorized', () => {
    replaceMock.mockClear();
    mockAuthState = {
      user: { id: 'u1', email: 'c@example.com', role: UserRole.CANDIDATE, name: 'Cand' },
      isLoading: false,
      isAuthenticated: true,
      logout: vi.fn(),
    };

    render(
      <ProtectedRoute allowedRoles={[UserRole.SUPER_ADMIN]}>
        <div>Admin Only</div>
      </ProtectedRoute>,
    );

    expect(screen.queryByText('Admin Only')).not.toBeInTheDocument();
    expect(replaceMock).toHaveBeenCalledWith('/unauthorized');
  });

  it('renders protected content for authorized role', () => {
    mockAuthState = {
      user: { id: 'sa', email: 'sa@example.com', role: UserRole.SUPER_ADMIN, name: 'Admin' },
      isLoading: false,
      isAuthenticated: true,
      logout: vi.fn(),
    };

    render(
      <ProtectedRoute allowedRoles={[UserRole.SUPER_ADMIN]}>
        <div>Admin Only</div>
      </ProtectedRoute>,
    );

    expect(screen.getByText('Admin Only')).toBeInTheDocument();
  });
});

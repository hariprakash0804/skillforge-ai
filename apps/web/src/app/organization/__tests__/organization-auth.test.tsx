import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import OrganizationLoginPage from '../login/page';
import OrganizationRegisterPage from '../register/page';

const pushMock = vi.fn();
const loginOrganizationMock = vi.fn();
const registerOrganizationMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
}));

vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({
    loginOrganization: loginOrganizationMock,
    registerOrganization: registerOrganizationMock,
  }),
}));

describe('Organization Authentication Pages', () => {
  it('renders Organization Sign In page with dedicated navigation links and validates input', async () => {
    const user = userEvent.setup();
    render(<OrganizationLoginPage />);

    expect(screen.getByRole('heading', { name: 'Organization Sign In' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /register organization/i })).toHaveAttribute(
      'href',
      '/organization/register',
    );
    expect(screen.getByRole('link', { name: /candidate sign in/i })).toHaveAttribute(
      'href',
      '/login',
    );

    await user.click(screen.getByRole('button', { name: /sign in to organization/i }));
    expect(await screen.findByText(/enter a valid work email address/i)).toBeInTheDocument();
    expect(await screen.findByText(/password is required/i)).toBeInTheDocument();
  });

  it('renders Organization Registration page and requires terms acceptance and matching passwords', async () => {
    const user = userEvent.setup();
    render(<OrganizationRegisterPage />);

    expect(
      screen.getByRole('heading', { name: 'Register Your Organization' }),
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText(/organization name/i), 'Acme Corp');
    await user.type(screen.getByLabelText(/administrator full name/i), 'Alex Morgan');
    await user.type(screen.getByLabelText(/work email/i), 'alex@acme.com');
    await user.type(screen.getByLabelText(/^password$/i), 'StrongP@ss123');
    await user.type(screen.getByLabelText(/confirm password/i), 'Mismatch@123');
    await user.click(screen.getByRole('button', { name: /create organization account/i }));

    expect(await screen.findByText(/passwords do not match/i)).toBeInTheDocument();
    expect(
      await screen.findByText(/you must accept the terms and conditions/i),
    ).toBeInTheDocument();
    expect(registerOrganizationMock).not.toHaveBeenCalled();
  });
});

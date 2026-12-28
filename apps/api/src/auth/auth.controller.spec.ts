import { ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import { AuthController, REFRESH_COOKIE_NAME } from './auth.controller';
import type { AuthService } from './auth.service';

describe('AuthController security', () => {
  const makeController = (env: Record<string, string>) => {
    const authService = {
      refresh: jest.fn(),
      logout: jest.fn(),
      login: jest.fn(),
      requestPasswordReset: jest.fn(),
      resetPassword: jest.fn(),
      verifyEmail: jest.fn(),
      resendEmailVerification: jest.fn(),
    } as unknown as jest.Mocked<AuthService>;

    const configService = {
      get: jest.fn((key: string) => env[key]),
    } as unknown as ConfigService;

    return { controller: new AuthController(authService, configService), authService };
  };

  it('always sets Secure cookies in production even if COOKIE_SECURE=false', async () => {
    const { controller, authService } = makeController({
      NODE_ENV: 'production',
      COOKIE_SECURE: 'false',
      CORS_ORIGIN: 'https://app.skillforge.example',
      API_PREFIX: 'api/v1',
    });

    authService.login.mockResolvedValue({
      response: {
        accessToken: 'acc',
        expiresIn: '15m',
        user: {} as never,
      },
      refreshToken: 'ref',
      refreshMaxAgeMs: 60_000,
    });

    const cookieSpy = jest.fn();
    const res = { cookie: cookieSpy, clearCookie: jest.fn() } as unknown as Response;
    const req = { headers: {}, ip: '127.0.0.1' } as unknown as Request;

    await controller.login({ email: 'a@example.com', password: 'pw' }, req, res);

    expect(cookieSpy).toHaveBeenCalledWith(
      REFRESH_COOKIE_NAME,
      'ref',
      expect.objectContaining({
        httpOnly: true,
        secure: true,
        sameSite: 'lax',
        path: '/api/v1/auth',
      }),
    );
  });

  it('blocks untrusted Origin on refresh and logout (CSRF protection)', async () => {
    const { controller, authService } = makeController({
      NODE_ENV: 'production',
      CORS_ORIGIN: 'https://app.skillforge.example',
    });

    const req = {
      headers: { origin: 'https://evil.example' },
      cookies: { [REFRESH_COOKIE_NAME]: 'tok' },
    } as unknown as Request;
    const res = { cookie: jest.fn(), clearCookie: jest.fn() } as unknown as Response;

    await expect(controller.refresh(req, res)).rejects.toThrow(ForbiddenException);
    await expect(controller.logout(req, res)).rejects.toThrow(ForbiddenException);
    expect(authService.refresh).not.toHaveBeenCalled();
    expect(authService.logout).not.toHaveBeenCalled();
  });

  it('allows trusted Origin on logout', async () => {
    const { controller, authService } = makeController({
      NODE_ENV: 'development',
      CORS_ORIGIN: 'http://localhost:3000, https://staging.skillforge.example',
    });

    const req = {
      headers: { origin: 'http://localhost:3000' },
      cookies: { [REFRESH_COOKIE_NAME]: 'tok' },
    } as unknown as Request;
    const res = { cookie: jest.fn(), clearCookie: jest.fn() } as unknown as Response;

    const result = await controller.logout(req, res);

    expect(authService.logout).toHaveBeenCalledWith('tok');
    expect(result).toEqual({ message: 'Logged out successfully' });
  });

  it('delegates forgot-password, reset-password, verify-email, and resend-verification safely', async () => {
    const { controller, authService } = makeController({
      NODE_ENV: 'production',
      CORS_ORIGIN: 'https://app.skillforge.example',
    });

    authService.requestPasswordReset.mockResolvedValue({
      message: 'If an account with that email exists, a password reset link has been sent.',
    });
    authService.resetPassword.mockResolvedValue({
      message: 'Password has been reset successfully. Please sign in with your new password.',
    });
    authService.verifyEmail.mockResolvedValue({
      message: 'Email address verified successfully.',
    });
    authService.resendEmailVerification.mockResolvedValue({
      message: 'If an unverified account with that email exists, a verification link has been sent.',
    });

    const clearCookieSpy = jest.fn();
    const res = { cookie: jest.fn(), clearCookie: clearCookieSpy } as unknown as Response;

    await expect(controller.forgotPassword({ email: 'user@example.com' })).resolves.toEqual({
      message: 'If an account with that email exists, a password reset link has been sent.',
    });
    await expect(
      controller.resetPassword({ token: 't'.repeat(32), newPassword: 'NewStrongP@ss1' }, res),
    ).resolves.toEqual({
      message: 'Password has been reset successfully. Please sign in with your new password.',
    });
    expect(clearCookieSpy).toHaveBeenCalledTimes(1);
    await expect(controller.verifyEmail({ token: 'v'.repeat(32) })).resolves.toEqual({
      message: 'Email address verified successfully.',
    });
    await expect(controller.resendVerification({ email: 'user@example.com' })).resolves.toEqual({
      message: 'If an unverified account with that email exists, a verification link has been sent.',
    });
  });

  it('forces Secure=true when COOKIE_SAME_SITE=none even outside production', async () => {
    const { controller, authService } = makeController({
      NODE_ENV: 'development',
      COOKIE_SAME_SITE: 'none',
      COOKIE_SECURE: 'false',
      COOKIE_DOMAIN: '  .skillforge.example  ',
      API_PREFIX: 'api/v1',
    });

    authService.login.mockResolvedValue({
      response: {
        accessToken: 'acc',
        expiresIn: '15m',
        user: {} as never,
      },
      refreshToken: 'ref',
      refreshMaxAgeMs: 60_000,
    });

    const cookieSpy = jest.fn();
    const res = { cookie: cookieSpy, clearCookie: jest.fn() } as unknown as Response;
    const req = { headers: {}, ip: '127.0.0.1' } as unknown as Request;

    await controller.login({ email: 'a@example.com', password: 'pw' }, req, res);

    expect(cookieSpy).toHaveBeenCalledWith(
      REFRESH_COOKIE_NAME,
      'ref',
      expect.objectContaining({
        httpOnly: true,
        secure: true,
        sameSite: 'none',
        domain: '.skillforge.example',
        path: '/api/v1/auth',
      }),
    );
  });

  it('supports COOKIE_SAME_SITE=strict and preserves httpOnly', async () => {
    const { controller, authService } = makeController({
      NODE_ENV: 'production',
      COOKIE_SAME_SITE: 'strict',
      API_PREFIX: 'api/v1',
    });

    authService.login.mockResolvedValue({
      response: {
        accessToken: 'acc',
        expiresIn: '15m',
        user: {} as never,
      },
      refreshToken: 'ref',
      refreshMaxAgeMs: 60_000,
    });

    const cookieSpy = jest.fn();
    const res = { cookie: cookieSpy, clearCookie: jest.fn() } as unknown as Response;
    const req = { headers: {}, ip: '127.0.0.1' } as unknown as Request;

    await controller.login({ email: 'a@example.com', password: 'pw' }, req, res);

    expect(cookieSpy).toHaveBeenCalledWith(
      REFRESH_COOKIE_NAME,
      'ref',
      expect.objectContaining({
        httpOnly: true,
        secure: true,
        sameSite: 'strict',
      }),
    );
  });
});

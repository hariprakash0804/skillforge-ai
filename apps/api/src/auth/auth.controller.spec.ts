import { ForbiddenException, NotImplementedException } from '@nestjs/common';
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

  it('returns 501 NotImplemented on forgot-password instead of claiming email delivery', async () => {
    const { controller } = makeController({ NODE_ENV: 'development' });

    await expect(controller.forgotPassword({ email: 'user@example.com' })).rejects.toThrow(
      NotImplementedException,
    );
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

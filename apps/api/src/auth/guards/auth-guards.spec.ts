import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { UserRole, UserStatus } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { RolesGuard } from './roles.guard';

const ACCESS_SECRET = 'test-access-secret-minimum-32-characters-long';

function createMockContext(headers: Record<string, string> = {}, user?: unknown): ExecutionContext {
  const request: Record<string, unknown> = { headers, user };
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  } as unknown as ExecutionContext;
}

describe('JwtAuthGuard & RolesGuard', () => {
  let jwtService: JwtService;
  let configService: ConfigService;
  let prismaMock: { user: { findUnique: jest.Mock } };

  beforeEach(() => {
    jwtService = new JwtService({});
    configService = {
      get: jest.fn((key: string) => (key === 'JWT_ACCESS_SECRET' ? ACCESS_SECRET : undefined)),
    } as unknown as ConfigService;
    prismaMock = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'user-1',
          email: 'admin@example.com',
          role: UserRole.SUPER_ADMIN,
          status: UserStatus.ACTIVE,
          isActive: true,
          deletedAt: null,
        }),
      },
    };
  });

  it('allows access to @Public() routes without a token', async () => {
    const reflector = { getAllAndOverride: jest.fn(() => true) } as unknown as Reflector;
    const guard = new JwtAuthGuard(jwtService, configService, reflector, prismaMock as unknown as PrismaService);

    await expect(createMockContext()).toBeDefined();
    await expect(guard.canActivate(createMockContext())).resolves.toBe(true);
  });

  it('rejects missing bearer token with UnauthorizedException', async () => {
    const reflector = { getAllAndOverride: jest.fn(() => false) } as unknown as Reflector;
    const guard = new JwtAuthGuard(jwtService, configService, reflector, prismaMock as unknown as PrismaService);

    await expect(guard.canActivate(createMockContext())).rejects.toThrow(UnauthorizedException);
  });

  it('accepts valid access token and attaches user to request', async () => {
    const token = await jwtService.signAsync(
      { sub: 'user-1', email: 'admin@example.com', role: UserRole.SUPER_ADMIN, type: 'access' },
      { secret: ACCESS_SECRET, expiresIn: '15m' },
    );
    const reflector = { getAllAndOverride: jest.fn(() => false) } as unknown as Reflector;
    const guard = new JwtAuthGuard(jwtService, configService, reflector, prismaMock as unknown as PrismaService);
    const ctx = createMockContext({ authorization: `Bearer ${token}` });

    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    const req = ctx.switchToHttp().getRequest<{ user?: { id: string; role: UserRole } }>();
    expect(req.user).toEqual({
      id: 'user-1',
      email: 'admin@example.com',
      role: UserRole.SUPER_ADMIN,
    });
  });

  it('immediately rejects unexpired access token for a SUSPENDED user', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce({
      id: 'user-1',
      email: 'admin@example.com',
      role: UserRole.CANDIDATE,
      status: UserStatus.SUSPENDED,
      isActive: false,
      deletedAt: null,
    });
    const token = await jwtService.signAsync(
      { sub: 'user-1', email: 'admin@example.com', role: UserRole.CANDIDATE, type: 'access' },
      { secret: ACCESS_SECRET, expiresIn: '15m' },
    );
    const reflector = { getAllAndOverride: jest.fn(() => false) } as unknown as Reflector;
    const guard = new JwtAuthGuard(jwtService, configService, reflector, prismaMock as unknown as PrismaService);

    await expect(
      guard.canActivate(createMockContext({ authorization: `Bearer ${token}` })),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects expired access token with UnauthorizedException', async () => {
    const token = await jwtService.signAsync(
      { sub: 'user-1', email: 'a@example.com', role: UserRole.CANDIDATE, type: 'access' },
      { secret: ACCESS_SECRET, expiresIn: '-10s' },
    );
    const reflector = { getAllAndOverride: jest.fn(() => false) } as unknown as Reflector;
    const guard = new JwtAuthGuard(jwtService, configService, reflector, prismaMock as unknown as PrismaService);

    await expect(
      guard.canActivate(createMockContext({ authorization: `Bearer ${token}` })),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects refresh token used as Bearer access token', async () => {
    const token = await jwtService.signAsync(
      { sub: 'user-1', jti: 'jti-1', type: 'refresh' },
      { secret: ACCESS_SECRET, expiresIn: '7d' },
    );
    const reflector = { getAllAndOverride: jest.fn(() => false) } as unknown as Reflector;
    const guard = new JwtAuthGuard(jwtService, configService, reflector, prismaMock as unknown as PrismaService);

    await expect(
      guard.canActivate(createMockContext({ authorization: `Bearer ${token}` })),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('RolesGuard allows user with required role and blocks unauthorized role', () => {
    const reflector = {
      getAllAndOverride: jest.fn(() => [UserRole.SUPER_ADMIN, UserRole.ORGANIZATION_ADMIN]),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);

    expect(
      guard.canActivate(
        createMockContext({}, { id: 'u1', email: 'org@example.com', role: UserRole.ORGANIZATION_ADMIN }),
      ),
    ).toBe(true);

    expect(() =>
      guard.canActivate(
        createMockContext({}, { id: 'u2', email: 'c@example.com', role: UserRole.CANDIDATE }),
      ),
    ).toThrow(ForbiddenException);

    expect(() => guard.canActivate(createMockContext())).toThrow(ForbiddenException);
  });
});

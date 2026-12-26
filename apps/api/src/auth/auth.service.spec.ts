import { ConflictException, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { MembershipStatus, OrganizationStatus, UserRole, UserStatus } from '@prisma/client';
import { Algorithm, hash as argon2Hash } from '@node-rs/argon2';
import type { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuthService } from './auth.service';

const ACCESS_SECRET = 'test-access-secret-minimum-32-characters-long';
const REFRESH_SECRET = 'test-refresh-secret-minimum-32-characters-long';

describe('AuthService', () => {
  let service: AuthService;
  let jwtService: JwtService;
  let auditMock: { record: jest.Mock };
  let prismaMock: {
    user: {
      findUnique: jest.Mock;
      create: jest.Mock;
    };
    organization: {
      findUnique: jest.Mock;
      create: jest.Mock;
    };
    organizationMember: {
      create: jest.Mock;
      findFirst: jest.Mock;
    };
    refreshToken: {
      create: jest.Mock;
      findUnique: jest.Mock;
      update: jest.Mock;
      updateMany: jest.Mock;
    };
    $transaction: jest.Mock;
  };

  const baseUser = {
    id: '11111111-1111-4111-8111-111111111111',
    email: 'priya@example.com',
    passwordHash: '',
    firstName: 'Priya',
    lastName: 'Sharma',
    role: UserRole.CANDIDATE,
    status: UserStatus.ACTIVE,
    isVerified: false,
    isActive: true,
    deletedAt: null,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };

  beforeAll(async () => {
    baseUser.passwordHash = await argon2Hash('StrongP@ss123', {
      algorithm: Algorithm.Argon2id,
      memoryCost: 16384,
      timeCost: 1,
      parallelism: 1,
    });
  });

  beforeEach(() => {
    prismaMock = {
      user: {
        findUnique: jest.fn(),
        create: jest.fn(),
      },
      organization: {
        findUnique: jest.fn(),
        create: jest.fn(),
      },
      organizationMember: {
        create: jest.fn(),
        findFirst: jest.fn(),
      },
      refreshToken: {
        create: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      $transaction: jest.fn(async (cb: (tx: unknown) => Promise<unknown>) => cb(prismaMock)),
    };

    auditMock = { record: jest.fn().mockResolvedValue(undefined) };

    const configMock = {
      get: jest.fn((key: string) => {
        const map: Record<string, string> = {
          JWT_ACCESS_SECRET: ACCESS_SECRET,
          JWT_REFRESH_SECRET: REFRESH_SECRET,
          JWT_ACCESS_EXPIRES_IN: '15m',
          JWT_REFRESH_EXPIRES_IN: '7d',
        };
        return map[key];
      }),
    } as unknown as ConfigService;

    jwtService = new JwtService({});
    service = new AuthService(
      prismaMock as unknown as PrismaService,
      jwtService,
      configMock,
      auditMock as unknown as AuditService,
    );
  });

  it('registers a new candidate, hashes password with Argon2id, and stores only hashed refresh token', async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);
    prismaMock.user.create.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
      ...baseUser,
      ...data,
    }));
    prismaMock.refreshToken.create.mockResolvedValue({ id: 'rt-1' });

    const result = await service.register(
      { name: 'Priya Sharma', email: 'Priya@Example.com', password: 'StrongP@ss123' },
      { userAgent: 'jest', ipAddress: '127.0.0.1' },
    );

    const createdUserArg = prismaMock.user.create.mock.calls[0][0].data;
    expect(createdUserArg.role).toBe(UserRole.CANDIDATE);
    expect(createdUserArg.email).toBe('priya@example.com');
    expect(createdUserArg.passwordHash).toMatch(/^\$argon2id\$/);
    expect(createdUserArg.passwordHash).not.toContain('StrongP@ss123');

    const storedTokenArg = prismaMock.refreshToken.create.mock.calls[0][0].data;
    expect(storedTokenArg.tokenHash).not.toBe(result.refreshToken);
    expect(storedTokenArg.tokenHash).toMatch(/^[a-f0-9]{64}$/);

    expect(result.response.accessToken).toBeTruthy();
    expect(result.response.user.name).toBe('Priya Sharma');
    expect(result.response.user.role).toBe(UserRole.CANDIDATE);
    expect('passwordHash' in result.response.user).toBe(false);
  });

  it('rejects duplicate email registration with ConflictException', async () => {
    prismaMock.user.findUnique.mockResolvedValue(baseUser);

    await expect(
      service.register({
        name: 'Priya Sharma',
        email: 'priya@example.com',
        password: 'StrongP@ss123',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('logs in with valid credentials', async () => {
    prismaMock.user.findUnique.mockResolvedValue(baseUser);
    prismaMock.refreshToken.create.mockResolvedValue({ id: 'rt-login' });

    const result = await service.login({
      email: 'priya@example.com',
      password: 'StrongP@ss123',
    });

    expect(result.response.accessToken).toBeTruthy();
    expect(result.refreshToken).toBeTruthy();
    expect(result.response.user.email).toBe('priya@example.com');
  });

  it('rejects invalid password with generic UnauthorizedException', async () => {
    prismaMock.user.findUnique.mockResolvedValue(baseUser);

    await expect(
      service.login({
        email: 'priya@example.com',
        password: 'WrongPassword!1',
      }),
    ).rejects.toThrow(new UnauthorizedException('Invalid email or password'));
  });

  it('rejects nonexistent account with generic UnauthorizedException', async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);

    await expect(
      service.login({
        email: 'missing@example.com',
        password: 'StrongP@ss123',
      }),
    ).rejects.toThrow(new UnauthorizedException('Invalid email or password'));
  });

  it('rotates refresh token atomically and links replacedByTokenId', async () => {
    const oldRefresh = await jwtService.signAsync(
      { sub: baseUser.id, jti: 'jti-1', type: 'refresh' },
      { secret: REFRESH_SECRET, expiresIn: '7d' },
    );

    prismaMock.refreshToken.findUnique.mockResolvedValue({
      id: 'old-rt-id',
      userId: baseUser.id,
      tokenHash: 'hash',
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
      user: baseUser,
    });
    prismaMock.refreshToken.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.refreshToken.create.mockResolvedValue({ id: 'new-rt-id' });
    prismaMock.refreshToken.update.mockResolvedValue({ id: 'old-rt-id' });

    const result = await service.refresh(oldRefresh);

    expect(result.response.accessToken).toBeTruthy();
    expect(result.refreshToken).not.toBe(oldRefresh);
    expect(prismaMock.refreshToken.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'old-rt-id', revokedAt: null },
      }),
    );
    expect(prismaMock.refreshToken.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'old-rt-id' },
        data: expect.objectContaining({
          replacedByTokenId: 'new-rt-id',
        }),
      }),
    );
  });

  it('prevents concurrent refresh race by revoking all sessions when atomic claim loses', async () => {
    const token = await jwtService.signAsync(
      { sub: baseUser.id, jti: 'jti-race', type: 'refresh' },
      { secret: REFRESH_SECRET, expiresIn: '7d' },
    );

    prismaMock.refreshToken.findUnique.mockResolvedValue({
      id: 'race-rt-id',
      userId: baseUser.id,
      tokenHash: 'hash',
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: null,
      user: baseUser,
    });
    // Simulate another concurrent request already claimed/revoked the token
    prismaMock.refreshToken.updateMany
      .mockResolvedValueOnce({ count: 0 })
      .mockResolvedValueOnce({ count: 2 });

    await expect(service.refresh(token)).rejects.toThrow(UnauthorizedException);
    expect(prismaMock.refreshToken.create).not.toHaveBeenCalled();
    expect(prismaMock.refreshToken.updateMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: { userId: baseUser.id, revokedAt: null },
      }),
    );
  });

  it('detects refresh token reuse and revokes all active sessions for the user', async () => {
    const reusedRefresh = await jwtService.signAsync(
      { sub: baseUser.id, jti: 'jti-reused', type: 'refresh' },
      { secret: REFRESH_SECRET, expiresIn: '7d' },
    );

    prismaMock.refreshToken.findUnique.mockResolvedValue({
      id: 'reused-rt-id',
      userId: baseUser.id,
      tokenHash: 'hash',
      expiresAt: new Date(Date.now() + 60_000),
      revokedAt: new Date(Date.now() - 10_000),
      user: baseUser,
    });
    prismaMock.refreshToken.updateMany.mockResolvedValue({ count: 3 });

    await expect(service.refresh(reusedRefresh)).rejects.toThrow(UnauthorizedException);
    expect(prismaMock.refreshToken.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: baseUser.id, revokedAt: null },
      }),
    );
  });

  it('revokes current token on logout', async () => {
    prismaMock.refreshToken.updateMany.mockResolvedValue({ count: 1 });

    await service.logout('some-refresh-token');

    expect(prismaMock.refreshToken.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ revokedAt: null }),
      }),
    );
  });

  it('revokes all active user sessions on logout-all', async () => {
    prismaMock.refreshToken.updateMany.mockResolvedValue({ count: 4 });

    await service.logoutAll(baseUser.id);

    expect(prismaMock.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { userId: baseUser.id, revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
  });

  it('registers an organization atomically with ORGANIZATION_ADMIN role and audit log', async () => {
    prismaMock.user.findUnique.mockResolvedValue(null);
    prismaMock.organization.findUnique.mockResolvedValue(null);
    prismaMock.user.create.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
      ...baseUser,
      ...data,
      id: 'org-admin-1',
    }));
    prismaMock.organization.create.mockResolvedValue({
      id: 'org-1',
      name: 'Acme Engineering',
      slug: 'acme-engineering',
      status: OrganizationStatus.ACTIVE,
      isActive: true,
    });
    prismaMock.organizationMember.create.mockResolvedValue({ id: 'mem-1' });
    prismaMock.refreshToken.create.mockResolvedValue({ id: 'rt-org-1' });

    const result = await service.registerOrganization({
      organizationName: 'Acme Engineering',
      name: 'Alex Morgan',
      email: 'alex@acme.com',
      password: 'StrongP@ss123',
      acceptTerms: true,
    });

    expect(result.response.user.role).toBe(UserRole.ORGANIZATION_ADMIN);
    expect(result.response.organization.slug).toBe('acme-engineering');
    expect(prismaMock.organizationMember.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        organizationId: 'org-1',
        userId: 'org-admin-1',
        role: UserRole.ORGANIZATION_ADMIN,
        status: MembershipStatus.ACTIVE,
      }),
    });
    expect(auditMock.record).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: 'org-1',
        action: 'ORGANIZATION_CREATED',
      }),
      prismaMock,
    );
  });

  it('rejects duplicate organization registration email or slug', async () => {
    prismaMock.user.findUnique.mockResolvedValueOnce(baseUser);
    await expect(
      service.registerOrganization({
        organizationName: 'Acme Engineering',
        name: 'Alex Morgan',
        email: 'priya@example.com',
        password: 'StrongP@ss123',
        acceptTerms: true,
      }),
    ).rejects.toThrow(ConflictException);

    prismaMock.user.findUnique.mockResolvedValueOnce(null);
    prismaMock.organization.findUnique.mockResolvedValueOnce({ id: 'existing-org' });
    await expect(
      service.registerOrganization({
        organizationName: 'Acme Engineering',
        name: 'Alex Morgan',
        email: 'new@acme.com',
        password: 'StrongP@ss123',
        acceptTerms: true,
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('allows organization login for active admin/recruiter and rejects candidate-only accounts', async () => {
    prismaMock.user.findUnique.mockResolvedValue(baseUser);
    prismaMock.organizationMember.findFirst.mockResolvedValueOnce(null);

    await expect(
      service.loginOrganization({
        email: 'priya@example.com',
        password: 'StrongP@ss123',
      }),
    ).rejects.toThrow(ForbiddenException);

    prismaMock.organizationMember.findFirst.mockResolvedValueOnce({
      organizationId: 'org-1',
    });
    prismaMock.refreshToken.create.mockResolvedValue({ id: 'rt-org-login' });

    const ok = await service.loginOrganization({
      email: 'priya@example.com',
      password: 'StrongP@ss123',
    });
    expect(ok.response.organizationId).toBe('org-1');
    expect(ok.response.accessToken).toBeTruthy();
  });
});

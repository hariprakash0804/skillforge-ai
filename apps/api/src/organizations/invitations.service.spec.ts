import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OrganizationStatus, UserRole } from '@prisma/client';
import type { AuditService } from '../audit/audit.service';
import type { EmailService } from '../email/email.service';
import type { PrismaService } from '../prisma/prisma.service';
import { InvitationsService } from './invitations.service';

describe('InvitationsService', () => {
  let auditMock: { record: jest.Mock };
  let prismaMock: {
    organizationMember: { findFirst: jest.Mock; upsert: jest.Mock };
    organizationInvitation: {
      findFirst: jest.Mock;
      findUnique: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      updateMany: jest.Mock;
    };
    $transaction: jest.Mock;
  };

  const emailMock = {
    sendOrganizationInvitation: jest.fn().mockResolvedValue({ status: 'MOCK_DEV', provider: 'mock' }),
  } as unknown as EmailService;

  const makeService = (nodeEnv: string) => {
    const config = {
      get: jest.fn((key: string) => (key === 'NODE_ENV' ? nodeEnv : undefined)),
    } as unknown as ConfigService;
    return new InvitationsService(
      prismaMock as unknown as PrismaService,
      auditMock as unknown as AuditService,
      config,
      emailMock,
    );
  };

  beforeEach(() => {
    prismaMock = {
      organizationMember: { findFirst: jest.fn(), upsert: jest.fn() },
      organizationInvitation: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      $transaction: jest.fn(async (cb: (tx: unknown) => Promise<unknown>) => cb(prismaMock)),
    };
    auditMock = { record: jest.fn().mockResolvedValue(undefined) };
  });

  it('creates an invitation storing only tokenHash and omits devToken in production', async () => {
    const service = makeService('production');
    prismaMock.organizationMember.findFirst.mockResolvedValue(null);
    prismaMock.organizationInvitation.findFirst.mockResolvedValue(null);
    prismaMock.organizationInvitation.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'inv-1',
        ...data,
        acceptedAt: null,
        revokedAt: null,
        createdAt: new Date(),
      }),
    );

    const result = await service.createInvitation(
      'org-1',
      { email: 'new@acme.com', role: UserRole.RECRUITER },
      'admin-1',
    );

    expect(result.devToken).toBeUndefined();
    const saved = prismaMock.organizationInvitation.create.mock.calls[0][0].data;
    expect(saved.tokenHash).toMatch(/^[a-f0-9]{64}$/);
    expect(auditMock.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'MEMBER_INVITED' }),
      prismaMock,
    );
  });

  it('rejects duplicate pending invitation and SUPER_ADMIN invitations', async () => {
    const service = makeService('development');
    await expect(
      service.createInvitation(
        'org-1',
        { email: 'sa@acme.com', role: UserRole.SUPER_ADMIN },
        'admin-1',
      ),
    ).rejects.toThrow(ForbiddenException);

    prismaMock.organizationMember.findFirst.mockResolvedValue(null);
    prismaMock.organizationInvitation.findFirst.mockResolvedValue({ id: 'inv-existing' });

    await expect(
      service.createInvitation(
        'org-1',
        { email: 'dup@acme.com', role: UserRole.RECRUITER },
        'admin-1',
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('rejects expired invitation or mismatched email on accept', async () => {
    const service = makeService('development');

    prismaMock.organizationInvitation.findUnique.mockResolvedValueOnce({
      id: 'inv-exp',
      organizationId: 'org-1',
      email: 'user@acme.com',
      role: UserRole.RECRUITER,
      expiresAt: new Date(Date.now() - 10_000),
      acceptedAt: null,
      revokedAt: null,
      organization: { status: OrganizationStatus.ACTIVE, deletedAt: null },
    });

    await expect(
      service.acceptInvitation('expired-token-value-12345', {
        id: 'u1',
        email: 'user@acme.com',
        role: UserRole.CANDIDATE,
      }),
    ).rejects.toThrow(BadRequestException);

    prismaMock.organizationInvitation.findUnique.mockResolvedValueOnce({
      id: 'inv-mismatch',
      organizationId: 'org-1',
      email: 'other@acme.com',
      role: UserRole.RECRUITER,
      expiresAt: new Date(Date.now() + 60_000),
      acceptedAt: null,
      revokedAt: null,
      organization: { status: OrganizationStatus.ACTIVE, deletedAt: null },
    });

    await expect(
      service.acceptInvitation('valid-token-value-123456', {
        id: 'u1',
        email: 'user@acme.com',
        role: UserRole.CANDIDATE,
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('atomically accepts valid invitation and writes audit log', async () => {
    const service = makeService('development');
    const now = new Date();
    prismaMock.organizationInvitation.findUnique.mockResolvedValue({
      id: 'inv-ok',
      organizationId: 'org-1',
      email: 'user@acme.com',
      role: UserRole.RECRUITER,
      expiresAt: new Date(Date.now() + 60_000),
      acceptedAt: null,
      revokedAt: null,
      organization: { status: OrganizationStatus.ACTIVE, deletedAt: null },
    });
    prismaMock.organizationInvitation.updateMany.mockResolvedValue({ count: 1 });
    prismaMock.organizationMember.upsert.mockResolvedValue({
      id: 'mem-new',
      organizationId: 'org-1',
      userId: 'u1',
      role: UserRole.RECRUITER,
      status: 'ACTIVE',
      joinedAt: now,
      createdAt: now,
      updatedAt: now,
      user: {
        id: 'u1',
        firstName: 'Sam',
        lastName: 'Lee',
        email: 'user@acme.com',
        status: 'ACTIVE',
      },
    });

    const member = await service.acceptInvitation('valid-token-value-123456', {
      id: 'u1',
      email: 'user@acme.com',
      role: UserRole.CANDIDATE,
    });

    expect(member.role).toBe(UserRole.RECRUITER);
    expect(auditMock.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'INVITATION_ACCEPTED', entityId: 'inv-ok' }),
      prismaMock,
    );
  });
});

import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { MembershipStatus, OrganizationStatus, UserRole } from '@prisma/client';
import type { AuditService } from '../audit/audit.service';
import type { PrismaService } from '../prisma/prisma.service';
import { OrganizationsService } from './organizations.service';

describe('OrganizationsService', () => {
  let service: OrganizationsService;
  let auditMock: { record: jest.Mock };
  let prismaMock: {
    organization: {
      findUnique: jest.Mock;
      findFirst: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      findMany: jest.Mock;
    };
    organizationMember: {
      create: jest.Mock;
      findFirst: jest.Mock;
      count: jest.Mock;
      update: jest.Mock;
    };
    $transaction: jest.Mock;
  };

  const now = new Date('2026-01-01T00:00:00.000Z');
  const orgRecord = {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Acme Engineering',
    slug: 'acme-engineering',
    description: null,
    logoUrl: null,
    website: null,
    status: OrganizationStatus.ACTIVE,
    isActive: true,
    deletedAt: null,
    createdAt: now,
    updatedAt: now,
  };

  beforeEach(() => {
    prismaMock = {
      organization: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        findMany: jest.fn(),
      },
      organizationMember: {
        create: jest.fn(),
        findFirst: jest.fn(),
        count: jest.fn(),
        update: jest.fn(),
      },
      $transaction: jest.fn(async (cb: (tx: unknown) => Promise<unknown>) => cb(prismaMock)),
    };
    auditMock = { record: jest.fn().mockResolvedValue(undefined) };
    service = new OrganizationsService(
      prismaMock as unknown as PrismaService,
      auditMock as unknown as AuditService,
    );
  });

  it('creates an organization, assigns creator as ORGANIZATION_ADMIN, and writes audit log', async () => {
    prismaMock.organization.findUnique.mockResolvedValue(null);
    prismaMock.organization.create.mockResolvedValue(orgRecord);
    prismaMock.organizationMember.create.mockResolvedValue({ id: 'mem-1' });

    const result = await service.create(
      { name: 'Acme Engineering', slug: 'acme-engineering' },
      { id: 'user-1', email: 'owner@acme.com', role: UserRole.CANDIDATE },
    );

    expect(result.myRole).toBe(UserRole.ORGANIZATION_ADMIN);
    expect(prismaMock.organizationMember.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        organizationId: orgRecord.id,
        userId: 'user-1',
        role: UserRole.ORGANIZATION_ADMIN,
        status: MembershipStatus.ACTIVE,
      }),
    });
    expect(auditMock.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'ORGANIZATION_CREATED', entityId: orgRecord.id }),
      prismaMock,
    );
  });

  it('rejects duplicate slug with ConflictException', async () => {
    prismaMock.organization.findUnique.mockResolvedValue(orgRecord);

    await expect(
      service.create(
        { name: 'Acme 2', slug: 'acme-engineering' },
        { id: 'user-1', email: 'owner@acme.com', role: UserRole.CANDIDATE },
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('blocks assigning SUPER_ADMIN inside an organization', async () => {
    await expect(
      service.updateMember(orgRecord.id, 'mem-1', { role: UserRole.SUPER_ADMIN }, 'actor-1'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('prevents demoting or removing the last active ORGANIZATION_ADMIN', async () => {
    prismaMock.organizationMember.findFirst.mockResolvedValue({
      id: 'mem-admin',
      organizationId: orgRecord.id,
      userId: 'u-admin',
      role: UserRole.ORGANIZATION_ADMIN,
      status: MembershipStatus.ACTIVE,
    });
    prismaMock.organizationMember.count.mockResolvedValue(1);

    await expect(
      service.updateMember(orgRecord.id, 'mem-admin', { role: UserRole.RECRUITER }, 'actor-1'),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.removeMember(orgRecord.id, 'mem-admin', 'actor-1'),
    ).rejects.toThrow(BadRequestException);
  });

  it('prevents a user from removing their own account with 403 Forbidden', async () => {
    prismaMock.organizationMember.findFirst.mockResolvedValue({
      id: 'mem-self',
      organizationId: orgRecord.id,
      userId: 'actor-self',
      role: UserRole.ORGANIZATION_ADMIN,
      status: MembershipStatus.ACTIVE,
    });
    prismaMock.organizationMember.count.mockResolvedValue(2);

    await expect(
      service.removeMember(orgRecord.id, 'mem-self', 'actor-self'),
    ).rejects.toThrow(new ForbiddenException('You cannot delete your own account.'));
    expect(prismaMock.organizationMember.update).not.toHaveBeenCalled();
  });

  it('allows an admin to remove another member and logs audit event', async () => {
    prismaMock.organizationMember.findFirst.mockResolvedValue({
      id: 'mem-other',
      organizationId: orgRecord.id,
      userId: 'other-user',
      role: UserRole.RECRUITER,
      status: MembershipStatus.ACTIVE,
    });
    prismaMock.organizationMember.update.mockResolvedValue({
      id: 'mem-other',
      status: MembershipStatus.REMOVED,
    });

    const result = await service.removeMember(orgRecord.id, 'mem-other', 'actor-admin');
    expect(result.message).toBe('Member removed successfully');
    expect(auditMock.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'MEMBER_REMOVED',
        entityId: 'mem-other',
      }),
      prismaMock,
    );
  });

  it('soft-deletes (archives) an organization and logs audit event', async () => {
    prismaMock.organization.update.mockResolvedValue({
      ...orgRecord,
      status: OrganizationStatus.ARCHIVED,
      isActive: false,
    });

    const result = await service.archive(orgRecord.id, 'actor-1');
    expect(result.message).toContain('archived');
    expect(prismaMock.organization.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: OrganizationStatus.ARCHIVED,
          isActive: false,
        }),
      }),
    );
    expect(auditMock.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'ORGANIZATION_ARCHIVED' }),
      prismaMock,
    );
  });
});

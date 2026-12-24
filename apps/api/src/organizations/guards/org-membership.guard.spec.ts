import { ExecutionContext, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { MembershipStatus, UserRole } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import { OrgMembershipGuard } from './org-membership.guard';

const ORG_ID = '11111111-1111-4111-8111-111111111111';

function makeContext(user: unknown, id = ORG_ID): ExecutionContext {
  const request: Record<string, unknown> = { user, params: { id } };
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

describe('OrgMembershipGuard (tenant isolation)', () => {
  const makePrisma = () => ({
    organization: { findFirst: jest.fn() },
    organizationMember: { findUnique: jest.fn() },
  });

  it('returns 404 for invalid org UUID or missing org', async () => {
    const prisma = makePrisma();
    prisma.organization.findFirst.mockResolvedValue(null);
    const reflector = { getAllAndOverride: jest.fn(() => undefined) } as unknown as Reflector;
    const guard = new OrgMembershipGuard(prisma as unknown as PrismaService, reflector);

    await expect(
      guard.canActivate(makeContext({ id: 'u1', email: 'a@x.com', role: UserRole.CANDIDATE }, 'bad-id')),
    ).rejects.toThrow(NotFoundException);

    await expect(
      guard.canActivate(makeContext({ id: 'u1', email: 'a@x.com', role: UserRole.CANDIDATE }, ORG_ID)),
    ).rejects.toThrow(NotFoundException);
  });

  it('denies cross-tenant access for non-member or suspended member', async () => {
    const prisma = makePrisma();
    prisma.organization.findFirst.mockResolvedValue({ id: ORG_ID });
    prisma.organizationMember.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'm1', role: UserRole.RECRUITER, status: MembershipStatus.SUSPENDED });

    const reflector = { getAllAndOverride: jest.fn(() => undefined) } as unknown as Reflector;
    const guard = new OrgMembershipGuard(prisma as unknown as PrismaService, reflector);

    await expect(
      guard.canActivate(makeContext({ id: 'u1', email: 'a@x.com', role: UserRole.RECRUITER })),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      guard.canActivate(makeContext({ id: 'u1', email: 'a@x.com', role: UserRole.RECRUITER })),
    ).rejects.toThrow(ForbiddenException);
  });

  it('enforces organization-specific role over global user role', async () => {
    const prisma = makePrisma();
    prisma.organization.findFirst.mockResolvedValue({ id: ORG_ID });
    prisma.organizationMember.findUnique.mockResolvedValue({
      id: 'm1',
      role: UserRole.RECRUITER,
      status: MembershipStatus.ACTIVE,
    });
    const reflector = {
      getAllAndOverride: jest.fn(() => [UserRole.ORGANIZATION_ADMIN]),
    } as unknown as Reflector;
    const guard = new OrgMembershipGuard(prisma as unknown as PrismaService, reflector);

    await expect(
      guard.canActivate(
        makeContext({ id: 'u1', email: 'a@x.com', role: UserRole.ORGANIZATION_ADMIN }),
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('allows SUPER_ADMIN platform override for active organization', async () => {
    const prisma = makePrisma();
    prisma.organization.findFirst.mockResolvedValue({ id: ORG_ID });
    const reflector = {
      getAllAndOverride: jest.fn(() => [UserRole.ORGANIZATION_ADMIN]),
    } as unknown as Reflector;
    const guard = new OrgMembershipGuard(prisma as unknown as PrismaService, reflector);
    const ctx = makeContext({ id: 'admin-1', email: 'sa@x.com', role: UserRole.SUPER_ADMIN });

    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    const req = ctx.switchToHttp().getRequest<{ orgMembership?: { isSuperAdminOverride: boolean } }>();
    expect(req.orgMembership?.isSuperAdminOverride).toBe(true);
  });
});

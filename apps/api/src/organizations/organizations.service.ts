import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  MembershipStatus,
  Organization,
  OrganizationMember,
  OrganizationStatus,
  UserRole,
} from '@prisma/client';
import type {
  OrganizationMemberSummary,
  OrganizationSummary,
} from '@skillforge/shared-types';
import { AuditService } from '../audit/audit.service';
import type { AuthenticatedUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import type { UpdateMemberDto } from './dto/membership-invitation.dto';
import type { CreateOrganizationDto, UpdateOrganizationDto } from './dto/organization.dto';

type MemberWithUser = OrganizationMember & {
  user: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    status: string;
  };
};

@Injectable()
export class OrganizationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  async create(dto: CreateOrganizationDto, actor: AuthenticatedUser): Promise<OrganizationSummary> {
    const slug = dto.slug.trim().toLowerCase();
    const existing = await this.prisma.organization.findUnique({ where: { slug } });
    if (existing) {
      throw new ConflictException('An organization with this slug already exists');
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const organization = await tx.organization.create({
        data: {
          name: dto.name.trim(),
          slug,
          description: dto.description?.trim() || null,
          logoUrl: dto.logoUrl?.trim() || null,
          website: dto.website?.trim() || null,
          status: OrganizationStatus.ACTIVE,
          isActive: true,
        },
      });

      await tx.organizationMember.create({
        data: {
          organizationId: organization.id,
          userId: actor.id,
          role: UserRole.ORGANIZATION_ADMIN,
          status: MembershipStatus.ACTIVE,
        },
      });

      await this.auditService.record(
        {
          organizationId: organization.id,
          actorId: actor.id,
          action: 'ORGANIZATION_CREATED',
          entityType: 'Organization',
          entityId: organization.id,
          metadata: { name: organization.name, slug: organization.slug },
        },
        tx,
      );

      return organization;
    });

    return this.mapOrganization(created, UserRole.ORGANIZATION_ADMIN);
  }

  async listForUser(actor: AuthenticatedUser): Promise<OrganizationSummary[]> {
    if (actor.role === UserRole.SUPER_ADMIN) {
      const orgs = await this.prisma.organization.findMany({
        where: { deletedAt: null, status: OrganizationStatus.ACTIVE },
        orderBy: { createdAt: 'desc' },
      });
      return orgs.map((org) => this.mapOrganization(org, UserRole.SUPER_ADMIN));
    }

    const memberships = await this.prisma.organizationMember.findMany({
      where: {
        userId: actor.id,
        status: MembershipStatus.ACTIVE,
        organization: {
          deletedAt: null,
          status: OrganizationStatus.ACTIVE,
        },
      },
      include: { organization: true },
      orderBy: { createdAt: 'desc' },
    });

    return memberships.map((m) => this.mapOrganization(m.organization, m.role));
  }

  async getById(organizationId: string, myRole: UserRole): Promise<OrganizationSummary> {
    const organization = await this.prisma.organization.findFirst({
      where: {
        id: organizationId,
        deletedAt: null,
        status: OrganizationStatus.ACTIVE,
      },
    });
    if (!organization) {
      throw new NotFoundException('Organization not found');
    }
    return this.mapOrganization(organization, myRole);
  }

  async update(
    organizationId: string,
    dto: UpdateOrganizationDto,
    actorId: string,
  ): Promise<OrganizationSummary> {
    if (dto.slug) {
      const normalizedSlug = dto.slug.trim().toLowerCase();
      const conflict = await this.prisma.organization.findFirst({
        where: {
          slug: normalizedSlug,
          id: { not: organizationId },
        },
      });
      if (conflict) {
        throw new ConflictException('An organization with this slug already exists');
      }
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const org = await tx.organization.update({
        where: { id: organizationId },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.slug !== undefined ? { slug: dto.slug.trim().toLowerCase() } : {}),
          ...(dto.description !== undefined ? { description: dto.description.trim() || null } : {}),
          ...(dto.logoUrl !== undefined ? { logoUrl: dto.logoUrl.trim() || null } : {}),
          ...(dto.website !== undefined ? { website: dto.website.trim() || null } : {}),
        },
      });

      await this.auditService.record(
        {
          organizationId,
          actorId,
          action: 'ORGANIZATION_UPDATED',
          entityType: 'Organization',
          entityId: organizationId,
          metadata: { changedFields: Object.keys(dto) },
        },
        tx,
      );

      return org;
    });

    return this.mapOrganization(updated);
  }

  async archive(organizationId: string, actorId: string): Promise<{ message: string }> {
    await this.prisma.$transaction(async (tx) => {
      await tx.organization.update({
        where: { id: organizationId },
        data: {
          status: OrganizationStatus.ARCHIVED,
          isActive: false,
          deletedAt: new Date(),
        },
      });

      await this.auditService.record(
        {
          organizationId,
          actorId,
          action: 'ORGANIZATION_ARCHIVED',
          entityType: 'Organization',
          entityId: organizationId,
        },
        tx,
      );
    });

    return { message: 'Organization archived successfully' };
  }

  async listMembers(organizationId: string): Promise<OrganizationMemberSummary[]> {
    const members = await this.prisma.organizationMember.findMany({
      where: {
        organizationId,
        status: { not: MembershipStatus.REMOVED },
      },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            status: true,
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    return members.map((member) => this.mapMember(member));
  }

  async getMember(organizationId: string, memberId: string): Promise<OrganizationMemberSummary> {
    const member = await this.prisma.organizationMember.findFirst({
      where: {
        id: memberId,
        organizationId,
        status: { not: MembershipStatus.REMOVED },
      },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            status: true,
          },
        },
      },
    });

    if (!member) {
      throw new NotFoundException('Organization member not found');
    }

    return this.mapMember(member);
  }

  async updateMember(
    organizationId: string,
    memberId: string,
    dto: UpdateMemberDto,
    actorId: string,
  ): Promise<OrganizationMemberSummary> {
    if (dto.role === UserRole.SUPER_ADMIN) {
      throw new ForbiddenException('Cannot assign SUPER_ADMIN role within an organization');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.organizationMember.findFirst({
        where: { id: memberId, organizationId },
      });

      if (!existing || existing.status === MembershipStatus.REMOVED) {
        throw new NotFoundException('Organization member not found');
      }

      if (existing.userId === actorId && dto.status === MembershipStatus.REMOVED) {
        throw new ForbiddenException('You cannot delete your own account.');
      }

      if (existing.userId === actorId && dto.status === MembershipStatus.SUSPENDED) {
        throw new ForbiddenException('You cannot suspend your own account.');
      }

      const nextRole = dto.role ?? existing.role;
      const nextStatus = dto.status ?? existing.status;

      const losesAdminAccess =
        existing.role === UserRole.ORGANIZATION_ADMIN &&
        existing.status === MembershipStatus.ACTIVE &&
        (nextRole !== UserRole.ORGANIZATION_ADMIN || nextStatus !== MembershipStatus.ACTIVE);

      if (losesAdminAccess) {
        const activeAdmins = await tx.organizationMember.count({
          where: {
            organizationId,
            role: UserRole.ORGANIZATION_ADMIN,
            status: MembershipStatus.ACTIVE,
          },
        });
        if (activeAdmins <= 1) {
          throw new BadRequestException(
            'Cannot demote, suspend, or remove the last active organization administrator',
          );
        }
      }

      const member = await tx.organizationMember.update({
        where: { id: existing.id },
        data: {
          role: nextRole,
          status: nextStatus,
        },
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              status: true,
            },
          },
        },
      });

      const action =
        dto.role && dto.role !== existing.role
          ? 'MEMBER_ROLE_CHANGED'
          : dto.status && dto.status !== existing.status
            ? `MEMBER_${dto.status}`
            : 'MEMBER_UPDATED';

      await this.auditService.record(
        {
          organizationId,
          actorId,
          action,
          entityType: 'OrganizationMember',
          entityId: member.id,
          metadata: {
            targetUserId: member.userId,
            previousRole: existing.role,
            newRole: nextRole,
            previousStatus: existing.status,
            newStatus: nextStatus,
          },
        },
        tx,
      );

      return member;
    });

    return this.mapMember(updated);
  }

  async removeMember(
    organizationId: string,
    memberId: string,
    actorId: string,
  ): Promise<{ message: string }> {
    await this.prisma.$transaction(async (tx) => {
      const existing = await tx.organizationMember.findFirst({
        where: { id: memberId, organizationId },
      });

      if (!existing || existing.status === MembershipStatus.REMOVED) {
        throw new NotFoundException('Organization member not found');
      }

      if (existing.userId === actorId) {
        throw new ForbiddenException('You cannot delete your own account.');
      }

      if (
        existing.role === UserRole.ORGANIZATION_ADMIN &&
        existing.status === MembershipStatus.ACTIVE
      ) {
        const activeAdmins = await tx.organizationMember.count({
          where: {
            organizationId,
            role: UserRole.ORGANIZATION_ADMIN,
            status: MembershipStatus.ACTIVE,
          },
        });
        if (activeAdmins <= 1) {
          throw new BadRequestException(
            'Cannot remove the last active organization administrator',
          );
        }
      }

      await tx.organizationMember.update({
        where: { id: existing.id },
        data: { status: MembershipStatus.REMOVED },
      });

      await this.auditService.record(
        {
          organizationId,
          actorId,
          action: 'MEMBER_REMOVED',
          entityType: 'OrganizationMember',
          entityId: existing.id,
          metadata: { targetUserId: existing.userId, role: existing.role },
        },
        tx,
      );
    });

    return { message: 'Member removed successfully' };
  }

  private mapOrganization(org: Organization, myRole?: UserRole): OrganizationSummary {
    return {
      id: org.id,
      name: org.name,
      slug: org.slug,
      description: org.description,
      logoUrl: org.logoUrl,
      website: org.website,
      status: org.status as OrganizationSummary['status'],
      ...(myRole ? { myRole: myRole as OrganizationSummary['myRole'] } : {}),
      createdAt: org.createdAt.toISOString(),
      updatedAt: org.updatedAt.toISOString(),
    };
  }

  private mapMember(member: MemberWithUser): OrganizationMemberSummary {
    return {
      id: member.id,
      organizationId: member.organizationId,
      userId: member.userId,
      role: member.role as OrganizationMemberSummary['role'],
      status: member.status as OrganizationMemberSummary['status'],
      joinedAt: member.joinedAt.toISOString(),
      createdAt: member.createdAt.toISOString(),
      updatedAt: member.updatedAt.toISOString(),
      user: {
        id: member.user.id,
        name: `${member.user.firstName} ${member.user.lastName}`.trim(),
        email: member.user.email,
        status: member.user.status as OrganizationMemberSummary['user']['status'],
      },
    };
  }
}

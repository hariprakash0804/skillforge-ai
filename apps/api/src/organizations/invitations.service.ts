import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  MembershipStatus,
  OrganizationInvitation,
  OrganizationStatus,
  UserRole,
} from '@prisma/client';
import type {
  OrganizationInvitationSummary,
  OrganizationMemberSummary,
} from '@skillforge/shared-types';
import { createHash, randomBytes } from 'node:crypto';
import { AuditService } from '../audit/audit.service';
import type { AuthenticatedUser } from '../auth/auth.types';
import { EmailService } from '../email/email.service';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateInvitationDto } from './dto/membership-invitation.dto';

@Injectable()
export class InvitationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly configService: ConfigService,
    private readonly emailService: EmailService,
  ) {}

  async createInvitation(
    organizationId: string,
    dto: CreateInvitationDto,
    actorId: string,
  ): Promise<OrganizationInvitationSummary> {
    if (dto.role === UserRole.SUPER_ADMIN) {
      throw new ForbiddenException('Cannot invite a user with SUPER_ADMIN role');
    }

    const email = dto.email.trim().toLowerCase();
    const now = new Date();

    const existingMember = await this.prisma.organizationMember.findFirst({
      where: {
        organizationId,
        status: MembershipStatus.ACTIVE,
        user: { email },
      },
    });
    if (existingMember) {
      throw new ConflictException('This user is already an active member of the organization');
    }

    const existingPending = await this.prisma.organizationInvitation.findFirst({
      where: {
        organizationId,
        email,
        acceptedAt: null,
        revokedAt: null,
        expiresAt: { gt: now },
      },
    });
    if (existingPending) {
      throw new ConflictException('A pending invitation already exists for this email');
    }

    const rawToken = randomBytes(32).toString('base64url');
    const tokenHash = this.hashToken(rawToken);
    const expiresInDays = dto.expiresInDays ?? 7;
    const expiresAt = new Date(now.getTime() + expiresInDays * 24 * 60 * 60 * 1000);

    const invitation = await this.prisma.$transaction(async (tx) => {
      const created = await tx.organizationInvitation.create({
        data: {
          organizationId,
          email,
          tokenHash,
          role: dto.role,
          expiresAt,
          invitedById: actorId,
        },
      });

      await this.auditService.record(
        {
          organizationId,
          actorId,
          action: 'MEMBER_INVITED',
          entityType: 'OrganizationInvitation',
          entityId: created.id,
          metadata: { email, role: dto.role, expiresAt: expiresAt.toISOString() },
        },
        tx,
      );

      return created;
    });

    const nodeEnv = this.configService.get<string>('NODE_ENV') ?? 'development';
    const isProduction = nodeEnv === 'production';

    const org = await this.prisma.organization?.findUnique?.({
      where: { id: organizationId },
      select: { name: true },
    });

    await this.emailService.sendOrganizationInvitation({
      to: email,
      organizationName: org?.name ?? 'SkillForge Organization',
      role: dto.role,
      token: rawToken,
      expiresAtIso: expiresAt.toISOString(),
      invitationId: invitation.id,
    });

    return {
      ...this.mapInvitation(invitation),
      ...(!isProduction ? { devToken: rawToken } : {}),
    };
  }

  async listInvitations(organizationId: string): Promise<OrganizationInvitationSummary[]> {
    const invitations = await this.prisma.organizationInvitation.findMany({
      where: { organizationId },
      orderBy: { createdAt: 'desc' },
    });

    return invitations.map((inv) => this.mapInvitation(inv));
  }

  async revokeInvitation(
    organizationId: string,
    invitationId: string,
    actorId: string,
  ): Promise<{ message: string }> {
    await this.prisma.$transaction(async (tx) => {
      const invitation = await tx.organizationInvitation.findFirst({
        where: { id: invitationId, organizationId },
      });

      if (!invitation) {
        throw new NotFoundException('Invitation not found');
      }
      if (invitation.acceptedAt) {
        throw new BadRequestException('Cannot revoke an invitation that has already been accepted');
      }
      if (invitation.revokedAt) {
        throw new BadRequestException('Invitation is already revoked');
      }

      await tx.organizationInvitation.update({
        where: { id: invitation.id },
        data: { revokedAt: new Date() },
      });

      await this.auditService.record(
        {
          organizationId,
          actorId,
          action: 'INVITATION_REVOKED',
          entityType: 'OrganizationInvitation',
          entityId: invitation.id,
          metadata: { email: invitation.email },
        },
        tx,
      );
    });

    return { message: 'Invitation revoked successfully' };
  }

  async acceptInvitation(
    rawToken: string,
    actor: AuthenticatedUser,
  ): Promise<OrganizationMemberSummary> {
    const tokenHash = this.hashToken(rawToken.trim());
    const now = new Date();

    const membership = await this.prisma.$transaction(async (tx) => {
      const invitation = await tx.organizationInvitation.findUnique({
        where: { tokenHash },
        include: { organization: true },
      });

      if (!invitation) {
        throw new NotFoundException('Invalid invitation token');
      }
      if (invitation.revokedAt) {
        throw new BadRequestException('This invitation has been revoked');
      }
      if (invitation.acceptedAt) {
        throw new BadRequestException('This invitation has already been accepted');
      }
      if (invitation.expiresAt <= now) {
        throw new BadRequestException('This invitation has expired');
      }
      if (
        invitation.organization.deletedAt ||
        invitation.organization.status !== OrganizationStatus.ACTIVE
      ) {
        throw new BadRequestException('This organization is no longer active');
      }

      if (invitation.email.toLowerCase() !== actor.email.toLowerCase()) {
        throw new ForbiddenException('This invitation was issued for a different email address');
      }

      // Atomically mark invitation accepted to prevent double acceptance races
      const claimed = await tx.organizationInvitation.updateMany({
        where: {
          id: invitation.id,
          acceptedAt: null,
          revokedAt: null,
        },
        data: { acceptedAt: now },
      });

      if (claimed.count === 0) {
        throw new BadRequestException('This invitation is no longer valid');
      }

      const member = await tx.organizationMember.upsert({
        where: {
          organizationId_userId: {
            organizationId: invitation.organizationId,
            userId: actor.id,
          },
        },
        create: {
          organizationId: invitation.organizationId,
          userId: actor.id,
          role: invitation.role,
          status: MembershipStatus.ACTIVE,
          joinedAt: now,
        },
        update: {
          role: invitation.role,
          status: MembershipStatus.ACTIVE,
          joinedAt: now,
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

      await this.auditService.record(
        {
          organizationId: invitation.organizationId,
          actorId: actor.id,
          action: 'INVITATION_ACCEPTED',
          entityType: 'OrganizationInvitation',
          entityId: invitation.id,
          metadata: { role: invitation.role, membershipId: member.id },
        },
        tx,
      );

      return member;
    });

    return {
      id: membership.id,
      organizationId: membership.organizationId,
      userId: membership.userId,
      role: membership.role as OrganizationMemberSummary['role'],
      status: membership.status as OrganizationMemberSummary['status'],
      joinedAt: membership.joinedAt.toISOString(),
      createdAt: membership.createdAt.toISOString(),
      updatedAt: membership.updatedAt.toISOString(),
      user: {
        id: membership.user.id,
        name: `${membership.user.firstName} ${membership.user.lastName}`.trim(),
        email: membership.user.email,
        status: membership.user.status as OrganizationMemberSummary['user']['status'],
      },
    };
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private mapInvitation(invitation: OrganizationInvitation): OrganizationInvitationSummary {
    return {
      id: invitation.id,
      organizationId: invitation.organizationId,
      email: invitation.email,
      role: invitation.role as OrganizationInvitationSummary['role'],
      expiresAt: invitation.expiresAt.toISOString(),
      acceptedAt: invitation.acceptedAt ? invitation.acceptedAt.toISOString() : null,
      revokedAt: invitation.revokedAt ? invitation.revokedAt.toISOString() : null,
      invitedById: invitation.invitedById,
      createdAt: invitation.createdAt.toISOString(),
    };
  }
}

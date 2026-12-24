import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { MembershipStatus, OrganizationStatus, UserRole } from '@prisma/client';
import type { AuthenticatedUser } from '../../auth/auth.types';
import { PrismaService } from '../../prisma/prisma.service';
import type { OrgRequest } from '../decorators/current-org-membership.decorator';
import { ORG_ROLES_KEY } from '../decorators/org-roles.decorator';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class OrgMembershipGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<OrgRequest & { user?: AuthenticatedUser }>();
    const user = request.user;
    if (!user) {
      throw new UnauthorizedException('Authentication required');
    }

    const rawOrgId = request.params?.id ?? request.params?.organizationId;
    const organizationId = typeof rawOrgId === 'string' ? rawOrgId : undefined;
    if (!organizationId || !UUID_REGEX.test(organizationId)) {
      throw new NotFoundException('Organization not found');
    }

    const organization = await this.prisma.organization.findFirst({
      where: {
        id: organizationId,
        deletedAt: null,
        status: OrganizationStatus.ACTIVE,
      },
      select: { id: true },
    });

    if (!organization) {
      throw new NotFoundException('Organization not found');
    }

    // Platform SUPER_ADMIN has explicit override access across active organizations
    if (user.role === UserRole.SUPER_ADMIN) {
      request.orgMembership = {
        organizationId,
        membershipId: null,
        role: UserRole.SUPER_ADMIN,
        isSuperAdminOverride: true,
      };
      return true;
    }

    const membership = await this.prisma.organizationMember.findUnique({
      where: {
        organizationId_userId: {
          organizationId,
          userId: user.id,
        },
      },
      select: {
        id: true,
        role: true,
        status: true,
      },
    });

    if (!membership || membership.status !== MembershipStatus.ACTIVE) {
      throw new ForbiddenException('You do not have access to this organization');
    }

    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(ORG_ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (requiredRoles && requiredRoles.length > 0 && !requiredRoles.includes(membership.role)) {
      throw new ForbiddenException('Insufficient organization permissions');
    }

    request.orgMembership = {
      organizationId,
      membershipId: membership.id,
      role: membership.role,
      isSuperAdminOverride: false,
    };
    return true;
  }
}

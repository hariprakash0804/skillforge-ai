import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { UserRole } from '@prisma/client';
import type { Request } from 'express';

export interface OrgMembershipContext {
  organizationId: string;
  membershipId: string | null;
  role: UserRole;
  isSuperAdminOverride: boolean;
}

export interface OrgRequest extends Request {
  orgMembership?: OrgMembershipContext;
}

export const CurrentOrgMembership = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): OrgMembershipContext | undefined => {
    const request = ctx.switchToHttp().getRequest<OrgRequest>();
    return request.orgMembership;
  },
);

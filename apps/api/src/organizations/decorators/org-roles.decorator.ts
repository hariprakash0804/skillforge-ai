import { SetMetadata } from '@nestjs/common';
import type { UserRole } from '@prisma/client';

export const ORG_ROLES_KEY = 'orgRoles';
export const OrgRoles = (...roles: UserRole[]) => SetMetadata(ORG_ROLES_KEY, roles);

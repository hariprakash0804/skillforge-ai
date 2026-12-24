import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { OrgMembershipGuard } from './guards/org-membership.guard';
import { InvitationsController } from './invitations.controller';
import { InvitationsService } from './invitations.service';
import { OrganizationsController } from './organizations.controller';
import { OrganizationsService } from './organizations.service';

@Module({
  imports: [AuthModule],
  controllers: [OrganizationsController, InvitationsController],
  providers: [OrganizationsService, InvitationsService, OrgMembershipGuard],
  exports: [OrganizationsService, InvitationsService, OrgMembershipGuard],
})
export class OrganizationsModule {}

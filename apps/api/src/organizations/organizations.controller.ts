import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import type {
  OrganizationInvitationSummary,
  OrganizationMemberSummary,
  OrganizationSummary,
} from '@skillforge/shared-types';
import type { AuthenticatedUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  CurrentOrgMembership,
  type OrgMembershipContext,
} from './decorators/current-org-membership.decorator';
import { OrgRoles } from './decorators/org-roles.decorator';
import { CreateInvitationDto, UpdateMemberDto } from './dto/membership-invitation.dto';
import { CreateOrganizationDto, UpdateOrganizationDto } from './dto/organization.dto';
import { OrgMembershipGuard } from './guards/org-membership.guard';
import { InvitationsService } from './invitations.service';
import { OrganizationsService } from './organizations.service';

@ApiTags('Organizations')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('organizations')
export class OrganizationsController {
  constructor(
    private readonly organizationsService: OrganizationsService,
    private readonly invitationsService: InvitationsService,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Create a new organization and become its admin' })
  @ApiCreatedResponse({ description: 'Organization created' })
  async create(
    @Body() dto: CreateOrganizationDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<OrganizationSummary> {
    return this.organizationsService.create(dto, user);
  }

  @Get()
  @ApiOperation({ summary: 'List organizations accessible to the current user' })
  @ApiOkResponse({ description: 'List of organizations' })
  async list(@CurrentUser() user: AuthenticatedUser): Promise<OrganizationSummary[]> {
    return this.organizationsService.listForUser(user);
  }

  @UseGuards(OrgMembershipGuard)
  @OrgRoles(UserRole.ORGANIZATION_ADMIN, UserRole.RECRUITER)
  @Get(':id')
  @ApiOperation({ summary: 'Get organization details (members with admin/recruiter role)' })
  @ApiOkResponse({ description: 'Organization details' })
  @ApiForbiddenResponse({ description: 'Not an authorized member of this organization' })
  @ApiNotFoundResponse({ description: 'Organization not found' })
  async getById(
    @Param('id') id: string,
    @CurrentOrgMembership() membership: OrgMembershipContext,
  ): Promise<OrganizationSummary> {
    return this.organizationsService.getById(id, membership.role);
  }

  @UseGuards(OrgMembershipGuard)
  @OrgRoles(UserRole.ORGANIZATION_ADMIN)
  @Patch(':id')
  @ApiOperation({ summary: 'Update organization profile (ORGANIZATION_ADMIN only)' })
  @ApiOkResponse({ description: 'Organization updated' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateOrganizationDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<OrganizationSummary> {
    return this.organizationsService.update(id, dto, user.id);
  }

  @UseGuards(OrgMembershipGuard)
  @OrgRoles(UserRole.ORGANIZATION_ADMIN)
  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Archive (soft-delete) an organization (ORGANIZATION_ADMIN only)' })
  @ApiOkResponse({ description: 'Organization archived' })
  async archive(
    @Param('id') id: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ message: string }> {
    return this.organizationsService.archive(id, user.id);
  }

  @UseGuards(OrgMembershipGuard)
  @OrgRoles(UserRole.ORGANIZATION_ADMIN, UserRole.RECRUITER)
  @Get(':id/members')
  @ApiOperation({ summary: 'List organization members' })
  async listMembers(@Param('id') id: string): Promise<OrganizationMemberSummary[]> {
    return this.organizationsService.listMembers(id);
  }

  @UseGuards(OrgMembershipGuard)
  @OrgRoles(UserRole.ORGANIZATION_ADMIN, UserRole.RECRUITER)
  @Get(':id/members/:memberId')
  @ApiOperation({ summary: 'Get a single organization member' })
  async getMember(
    @Param('id') id: string,
    @Param('memberId') memberId: string,
  ): Promise<OrganizationMemberSummary> {
    return this.organizationsService.getMember(id, memberId);
  }

  @UseGuards(OrgMembershipGuard)
  @OrgRoles(UserRole.ORGANIZATION_ADMIN)
  @Patch(':id/members/:memberId')
  @ApiOperation({ summary: 'Update member role or status (ORGANIZATION_ADMIN only)' })
  async updateMember(
    @Param('id') id: string,
    @Param('memberId') memberId: string,
    @Body() dto: UpdateMemberDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<OrganizationMemberSummary> {
    return this.organizationsService.updateMember(id, memberId, dto, user.id);
  }

  @UseGuards(OrgMembershipGuard)
  @OrgRoles(UserRole.ORGANIZATION_ADMIN)
  @Delete(':id/members/:memberId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Remove a member from the organization (ORGANIZATION_ADMIN only)' })
  async removeMember(
    @Param('id') id: string,
    @Param('memberId') memberId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ message: string }> {
    return this.organizationsService.removeMember(id, memberId, user.id);
  }

  @UseGuards(OrgMembershipGuard)
  @OrgRoles(UserRole.ORGANIZATION_ADMIN)
  @Post(':id/invitations')
  @ApiOperation({ summary: 'Create an invitation to join the organization' })
  @ApiCreatedResponse({ description: 'Invitation created (devToken omitted in production)' })
  async createInvitation(
    @Param('id') id: string,
    @Body() dto: CreateInvitationDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<OrganizationInvitationSummary> {
    return this.invitationsService.createInvitation(id, dto, user.id);
  }

  @UseGuards(OrgMembershipGuard)
  @OrgRoles(UserRole.ORGANIZATION_ADMIN, UserRole.RECRUITER)
  @Get(':id/invitations')
  @ApiOperation({ summary: 'List invitations for the organization' })
  async listInvitations(@Param('id') id: string): Promise<OrganizationInvitationSummary[]> {
    return this.invitationsService.listInvitations(id);
  }

  @UseGuards(OrgMembershipGuard)
  @OrgRoles(UserRole.ORGANIZATION_ADMIN)
  @Post(':id/invitations/:invitationId/revoke')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Revoke a pending organization invitation' })
  async revokeInvitation(
    @Param('id') id: string,
    @Param('invitationId') invitationId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ message: string }> {
    return this.invitationsService.revokeInvitation(id, invitationId, user.id);
  }
}

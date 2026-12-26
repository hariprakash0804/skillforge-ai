import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { OrganizationStatus, UserRole, UserStatus } from '@prisma/client';
import { IsEnum } from 'class-validator';
import type { AuthenticatedUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { AdminService } from './admin.service';

class UpdateOrgStatusDto {
  @IsEnum(OrganizationStatus)
  status!: OrganizationStatus;
}

class UpdateUserStatusDto {
  @IsEnum(UserStatus)
  status!: UserStatus;
}

@ApiTags('Super Admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.SUPER_ADMIN)
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('overview')
  @ApiOperation({ summary: 'Platform-wide KPIs (SUPER_ADMIN only)' })
  async getOverview() {
    return this.adminService.getPlatformOverview();
  }

  @Get('monitoring')
  @ApiOperation({ summary: 'Health, queue lease, and provider monitoring (SUPER_ADMIN only)' })
  async getMonitoring() {
    return this.adminService.getPlatformMonitoring();
  }

  @Get('organizations')
  @ApiOperation({ summary: 'List and search all organizations (SUPER_ADMIN only)' })
  async listOrganizations(
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.adminService.listOrganizations(
      search,
      page ? Number(page) : 1,
      limit ? Number(limit) : 20,
    );
  }

  @Patch('organizations/:orgId/status')
  @ApiOperation({ summary: 'Activate or archive an organization (SUPER_ADMIN only)' })
  async updateOrgStatus(
    @Param('orgId') orgId: string,
    @Body() dto: UpdateOrgStatusDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.adminService.updateOrganizationStatus(orgId, dto.status, user.id);
  }

  @Get('users')
  @ApiOperation({ summary: 'List, search, and filter all platform users (SUPER_ADMIN only)' })
  async listUsers(
    @Query('search') search?: string,
    @Query('role') role?: UserRole,
    @Query('status') status?: UserStatus,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.adminService.listUsers(
      search,
      role,
      status,
      page ? Number(page) : 1,
      limit ? Number(limit) : 20,
    );
  }

  @Patch('users/:userId/status')
  @ApiOperation({ summary: 'Suspend or reactivate a user account (SUPER_ADMIN only)' })
  async updateUserStatus(
    @Param('userId') userId: string,
    @Body() dto: UpdateUserStatusDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.adminService.updateUserStatus(userId, dto.status, user.id);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Get('export/organizations.csv')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="organizations-report.csv"')
  @ApiOperation({ summary: 'Export platform organizations report as CSV (SUPER_ADMIN only)' })
  async exportOrganizations(): Promise<string> {
    return this.adminService.exportOrganizationsCsv();
  }
}

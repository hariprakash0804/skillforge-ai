import {
  Controller,
  Get,
  Header,
  Param,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { UserRole } from '@prisma/client';
import type { AuthenticatedUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { OrgRoles } from '../organizations/decorators/org-roles.decorator';
import { OrgMembershipGuard } from '../organizations/guards/org-membership.guard';
import { AnalyticsService } from './analytics.service';

@ApiTags('Analytics & Reporting')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @UseGuards(OrgMembershipGuard)
  @OrgRoles(UserRole.ORGANIZATION_ADMIN, UserRole.RECRUITER)
  @Get('organizations/:id/analytics/overview')
  @ApiOperation({ summary: 'Get organization assessment and evaluation analytics' })
  async getOrgOverview(
    @Param('id') organizationId: string,
    @Query('days') days?: string,
  ) {
    return this.analyticsService.getOrganizationAnalytics(
      organizationId,
      days ? Number(days) : 30,
    );
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @UseGuards(OrgMembershipGuard)
  @OrgRoles(UserRole.ORGANIZATION_ADMIN, UserRole.RECRUITER)
  @Get('organizations/:id/analytics/export/evaluations.csv')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="evaluations-report.csv"')
  @ApiOperation({ summary: 'Export organization evaluation summaries as CSV' })
  async exportOrgEvaluations(
    @Param('id') organizationId: string,
    @Res({ passthrough: true }) res?: Response,
  ): Promise<string> {
    const result = await this.analyticsService.exportOrganizationEvaluationsCsvWithMeta(organizationId);
    res?.setHeader('X-Export-Row-Count', String(result.rowCount));
    res?.setHeader('X-Export-Truncated', result.truncated ? 'true' : 'false');
    return result.csv;
  }

  @Get('candidates/me/analytics')
  @ApiOperation({ summary: 'Get analytics and progress trend for the signed-in candidate' })
  async getMyAnalytics(@CurrentUser() user: AuthenticatedUser) {
    return this.analyticsService.getCandidateAnalytics(user.id);
  }
}

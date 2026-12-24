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
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import type { AssessmentSummary, PaginatedResponse } from '@skillforge/shared-types';
import type { AuthenticatedUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { OrgRoles } from '../organizations/decorators/org-roles.decorator';
import { OrgMembershipGuard } from '../organizations/guards/org-membership.guard';
import { AssessmentsService } from './assessments.service';
import {
  CreateAssessmentDto,
  QueryAssessmentsDto,
  UpdateAssessmentDto,
} from './dto/assessment.dto';

@ApiTags('Assessments')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, OrgMembershipGuard)
@OrgRoles(UserRole.ORGANIZATION_ADMIN, UserRole.RECRUITER)
@Controller('organizations/:id/assessments')
export class AssessmentsController {
  constructor(private readonly assessmentsService: AssessmentsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a new draft assessment' })
  async create(
    @Param('id') organizationId: string,
    @Body() dto: CreateAssessmentDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AssessmentSummary> {
    return this.assessmentsService.create(organizationId, dto, user.id);
  }

  @Get()
  @ApiOperation({ summary: 'List assessments with search, filter, sort, and pagination' })
  async list(
    @Param('id') organizationId: string,
    @Query() query: QueryAssessmentsDto,
  ): Promise<PaginatedResponse<AssessmentSummary>> {
    return this.assessmentsService.list(organizationId, query);
  }

  @Get(':assessmentId')
  @ApiOperation({ summary: 'Get assessment details with sections and questions' })
  async getById(
    @Param('id') organizationId: string,
    @Param('assessmentId') assessmentId: string,
  ): Promise<AssessmentSummary> {
    return this.assessmentsService.getById(organizationId, assessmentId);
  }

  @Patch(':assessmentId')
  @ApiOperation({ summary: 'Update a DRAFT assessment (published assessments are immutable)' })
  async update(
    @Param('id') organizationId: string,
    @Param('assessmentId') assessmentId: string,
    @Body() dto: UpdateAssessmentDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AssessmentSummary> {
    return this.assessmentsService.update(organizationId, assessmentId, dto, user.id);
  }

  @Delete(':assessmentId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Archive a draft assessment (published assessments cannot be deleted)' })
  async remove(
    @Param('id') organizationId: string,
    @Param('assessmentId') assessmentId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ message: string }> {
    return this.assessmentsService.remove(organizationId, assessmentId, user.id);
  }

  @Post(':assessmentId/publish')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Validate completeness and publish a draft assessment with snapshot' })
  async publish(
    @Param('id') organizationId: string,
    @Param('assessmentId') assessmentId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AssessmentSummary> {
    return this.assessmentsService.publish(organizationId, assessmentId, user.id);
  }

  @Post(':assessmentId/archive')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Archive an assessment while preserving historical records' })
  async archive(
    @Param('id') organizationId: string,
    @Param('assessmentId') assessmentId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ message: string }> {
    return this.assessmentsService.archive(organizationId, assessmentId, user.id);
  }

  @Post(':assessmentId/duplicate')
  @ApiOperation({ summary: 'Duplicate an assessment into a new editable DRAFT' })
  async duplicate(
    @Param('id') organizationId: string,
    @Param('assessmentId') assessmentId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<AssessmentSummary> {
    return this.assessmentsService.duplicate(organizationId, assessmentId, user.id);
  }
}

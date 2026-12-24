import {
  Body,
  Controller,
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
import type { AuthenticatedUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { OrgRoles } from '../organizations/decorators/org-roles.decorator';
import { OrgMembershipGuard } from '../organizations/guards/org-membership.guard';
import {
  OverrideQuestionScoreDto,
  QueryEvaluationsDto,
  ReviewEvaluationDto,
} from './dto/evaluation.dto';
import { EvaluationService } from './evaluation.service';

@ApiTags('Evaluations')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class EvaluationController {
  constructor(private readonly evaluationService: EvaluationService) {}

  @Post('attempts/:attemptId/evaluate')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Trigger automated evaluation for a submitted attempt' })
  async trigger(
    @Param('attemptId') attemptId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.evaluationService.triggerEvaluation(attemptId, user);
  }

  @Get('attempts/:attemptId/evaluation')
  @ApiOperation({ summary: 'Get evaluation results for an attempt' })
  async getByAttempt(
    @Param('attemptId') attemptId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.evaluationService.getEvaluationByAttempt(attemptId, user);
  }

  @Get('candidates/me/results')
  @ApiOperation({ summary: 'List permitted evaluation results for the signed-in candidate' })
  async listCandidateResults(@CurrentUser() user: AuthenticatedUser) {
    return this.evaluationService.listCandidateResults(user.id);
  }

  @Get('evaluations/:evaluationId')
  @ApiOperation({ summary: 'Get an evaluation by ID (authorized candidate or org reviewer)' })
  async getById(
    @Param('evaluationId') evaluationId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.evaluationService.getEvaluationById(evaluationId, user);
  }

  @UseGuards(OrgMembershipGuard)
  @OrgRoles(UserRole.ORGANIZATION_ADMIN, UserRole.RECRUITER)
  @Get('organizations/:id/evaluations')
  @ApiOperation({ summary: 'List evaluations for an organization' })
  async listForOrg(
    @Param('id') organizationId: string,
    @Query() query: QueryEvaluationsDto,
  ) {
    return this.evaluationService.listForOrganization(organizationId, query);
  }

  @UseGuards(OrgMembershipGuard)
  @OrgRoles(UserRole.ORGANIZATION_ADMIN, UserRole.RECRUITER)
  @Get('organizations/:id/evaluations/:evaluationId')
  @ApiOperation({ summary: 'Get detailed evaluation for organization review' })
  async getForOrg(
    @Param('id') organizationId: string,
    @Param('evaluationId') evaluationId: string,
  ) {
    return this.evaluationService.getForOrganization(organizationId, evaluationId);
  }

  @UseGuards(OrgMembershipGuard)
  @OrgRoles(UserRole.ORGANIZATION_ADMIN, UserRole.RECRUITER)
  @Post('organizations/:id/evaluations/:evaluationId/review')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Mark an evaluation as reviewed by recruiter/admin' })
  async review(
    @Param('id') organizationId: string,
    @Param('evaluationId') evaluationId: string,
    @Body() dto: ReviewEvaluationDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.evaluationService.markReviewed(organizationId, evaluationId, dto, user.id);
  }

  @UseGuards(OrgMembershipGuard)
  @OrgRoles(UserRole.ORGANIZATION_ADMIN, UserRole.RECRUITER)
  @Patch('organizations/:id/evaluations/:evaluationId/questions/:questionEvaluationId')
  @ApiOperation({ summary: 'Manually override score and feedback for a question evaluation' })
  async overrideScore(
    @Param('id') organizationId: string,
    @Param('evaluationId') evaluationId: string,
    @Param('questionEvaluationId') questionEvaluationId: string,
    @Body() dto: OverrideQuestionScoreDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.evaluationService.overrideQuestionScore(
      organizationId,
      evaluationId,
      questionEvaluationId,
      dto,
      user.id,
    );
  }
}

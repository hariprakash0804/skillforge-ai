import { Body, Controller, Get, HttpCode, HttpStatus, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { UserRole } from '@prisma/client';
import type { AuthenticatedUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { OrgRoles } from '../organizations/decorators/org-roles.decorator';
import { OrgMembershipGuard } from '../organizations/guards/org-membership.guard';
import { AiUsageService } from './ai-usage.service';
import { AiService } from './ai.service';
import {
  AnalyzePerformanceDto,
  GenerateAssessmentDto,
  GenerateQuestionsDto,
} from './dto/ai.dto';

@ApiTags('AI Studio')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, OrgMembershipGuard)
@OrgRoles(UserRole.ORGANIZATION_ADMIN, UserRole.RECRUITER)
@Controller('organizations/:id/ai')
export class AiController {
  constructor(
    private readonly aiService: AiService,
    private readonly usageService: AiUsageService,
  ) {}

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post('generate-questions')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Generate draft questions using configured AI provider (human review required)' })
  async generateQuestions(
    @Param('id') organizationId: string,
    @Body() dto: GenerateQuestionsDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.aiService.generateQuestions(organizationId, user.id, dto);
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post('generate-assessment')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Generate a draft assessment blueprint (never auto-publishes)' })
  async generateAssessment(
    @Param('id') organizationId: string,
    @Body() dto: GenerateAssessmentDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.aiService.generateAssessment(organizationId, user.id, dto);
  }

  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post('analyze-performance')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Analyze authorized completed evaluations for organization insights' })
  async analyzePerformance(
    @Param('id') organizationId: string,
    @Body() dto: AnalyzePerformanceDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.aiService.analyzePerformance(organizationId, user.id, dto.assessmentId);
  }

  @Get('usage')
  @ApiOperation({ summary: 'Get organization AI usage statistics and daily quota' })
  async getUsage(@Param('id') organizationId: string) {
    return this.usageService.getOrganizationSummary(organizationId);
  }
}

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
import type { PaginatedResponse, QuestionSummary } from '@skillforge/shared-types';
import type { AuthenticatedUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { OrgRoles } from '../organizations/decorators/org-roles.decorator';
import { OrgMembershipGuard } from '../organizations/guards/org-membership.guard';
import {
  BulkCreateQuestionsDto,
  CreateQuestionDto,
  QueryQuestionsDto,
  UpdateQuestionDto,
} from './dto/question.dto';
import { QuestionsService } from './questions.service';

@ApiTags('Question Bank')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, OrgMembershipGuard)
@OrgRoles(UserRole.ORGANIZATION_ADMIN, UserRole.RECRUITER)
@Controller('organizations/:id/questions')
export class QuestionsController {
  constructor(private readonly questionsService: QuestionsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a reusable question in the organization question bank' })
  async create(
    @Param('id') organizationId: string,
    @Body() dto: CreateQuestionDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<QuestionSummary> {
    return this.questionsService.create(organizationId, dto, user.id);
  }

  @Post('bulk')
  @ApiOperation({ summary: 'Bulk create questions in the organization question bank' })
  async bulkCreate(
    @Param('id') organizationId: string,
    @Body() dto: BulkCreateQuestionsDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ createdCount: number; items: QuestionSummary[] }> {
    return this.questionsService.bulkCreate(organizationId, dto, user.id);
  }

  @Get('categories')
  @ApiOperation({ summary: 'List distinct question categories for the organization' })
  async listCategories(@Param('id') organizationId: string): Promise<string[]> {
    return this.questionsService.listCategories(organizationId);
  }

  @Get('tags')
  @ApiOperation({ summary: 'List distinct question tags for the organization' })
  async listTags(@Param('id') organizationId: string): Promise<string[]> {
    return this.questionsService.listTags(organizationId);
  }

  @Get()
  @ApiOperation({ summary: 'Search and filter organization questions' })
  async list(
    @Param('id') organizationId: string,
    @Query() query: QueryQuestionsDto,
  ): Promise<PaginatedResponse<QuestionSummary>> {
    return this.questionsService.list(organizationId, query);
  }

  @Get(':questionId')
  @ApiOperation({ summary: 'Get a question with full configuration (recruiter/admin only)' })
  async getById(
    @Param('id') organizationId: string,
    @Param('questionId') questionId: string,
  ): Promise<QuestionSummary> {
    return this.questionsService.getById(organizationId, questionId);
  }

  @Patch(':questionId')
  @ApiOperation({ summary: 'Update a question in the question bank' })
  async update(
    @Param('id') organizationId: string,
    @Param('questionId') questionId: string,
    @Body() dto: UpdateQuestionDto,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<QuestionSummary> {
    return this.questionsService.update(organizationId, questionId, dto, user.id);
  }

  @Delete(':questionId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Archive a question (blocked if assigned to a published assessment)' })
  async remove(
    @Param('id') organizationId: string,
    @Param('questionId') questionId: string,
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<{ message: string }> {
    return this.questionsService.remove(organizationId, questionId, user.id);
  }
}

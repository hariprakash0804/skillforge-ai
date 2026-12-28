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
  Put,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { UserRole } from '@prisma/client';
import type { Response } from 'express';
import type { AuthenticatedUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { OrgRoles } from '../organizations/decorators/org-roles.decorator';
import { OrgMembershipGuard } from '../organizations/guards/org-membership.guard';
import { buildContentDisposition, DEFAULT_MAX_UPLOAD_BYTES } from '../storage/file-security';
import { CandidateService, type UploadedBinaryFile } from './candidate.service';
import {
  CreateAssessmentInvitationDto,
  SaveCandidateAnswerDto,
  UpdateCandidateProfileDto,
} from './dto/candidate.dto';

@ApiTags('Candidate Portal')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class CandidateController {
  constructor(private readonly candidateService: CandidateService) {}

  // ==================== Candidate Profile ====================

  @Get('candidates/me')
  @ApiOperation({ summary: 'Get or initialize current candidate profile' })
  async getMyProfile(@CurrentUser() user: AuthenticatedUser) {
    return this.candidateService.getOrCreateProfile(user.id);
  }

  @Patch('candidates/me')
  @ApiOperation({ summary: 'Update current candidate profile' })
  async updateMyProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateCandidateProfileDto,
  ) {
    return this.candidateService.updateProfile(user.id, dto);
  }

  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  @Post('candidates/me/resume')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: DEFAULT_MAX_UPLOAD_BYTES },
    }),
  )
  @ApiOperation({
    summary: 'Upload private candidate resume (magic-byte validation + fail-closed malware scan)',
  })
  async uploadResume(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file: UploadedBinaryFile | undefined,
  ) {
    return this.candidateService.uploadResumeFile(user.id, file);
  }

  @Get('candidates/me/resume/status')
  @ApiOperation({ summary: 'Get current candidate resume file metadata and scan status' })
  async getResumeStatus(@CurrentUser() user: AuthenticatedUser) {
    return this.candidateService.getResumeStatus(user.id);
  }

  @Get('candidates/me/resume/download')
  @ApiOperation({ summary: 'Download current candidate private resume (signed URL or authorized stream)' })
  async downloadMyResume(
    @CurrentUser() user: AuthenticatedUser,
    @Res() res: Response,
  ): Promise<void> {
    const descriptor = await this.candidateService.downloadMyResume(user.id);
    if (descriptor.mode === 'signed_url') {
      res.setHeader('Cache-Control', 'private, no-store');
      res.status(HttpStatus.OK).json(descriptor);
      return;
    }
    res.setHeader('Content-Type', descriptor.contentType);
    res.setHeader('Content-Disposition', buildContentDisposition(descriptor.safeFileName));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    res.status(HttpStatus.OK).send(descriptor.content);
  }

  @UseGuards(OrgMembershipGuard)
  @OrgRoles(UserRole.ORGANIZATION_ADMIN, UserRole.RECRUITER)
  @Get('organizations/:id/candidates/:candidateId/resume/download')
  @ApiOperation({
    summary: 'Authorized tenant-scoped download of an invited candidate resume',
  })
  async downloadCandidateResumeForOrg(
    @Param('id') organizationId: string,
    @Param('candidateId') candidateId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Res() res: Response,
  ): Promise<void> {
    const descriptor = await this.candidateService.downloadCandidateResumeForOrg(
      organizationId,
      candidateId,
      user.id,
    );
    if (descriptor.mode === 'signed_url') {
      res.setHeader('Cache-Control', 'private, no-store');
      res.status(HttpStatus.OK).json(descriptor);
      return;
    }
    res.setHeader('Content-Type', descriptor.contentType);
    res.setHeader('Content-Disposition', buildContentDisposition(descriptor.safeFileName));
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    res.status(HttpStatus.OK).send(descriptor.content);
  }

  @Delete('candidates/me/resume')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Soft-delete resume record and remove private stored object' })
  async deleteResume(@CurrentUser() user: AuthenticatedUser) {
    return this.candidateService.deleteResume(user.id);
  }

  @Get('candidates/me/assessments')
  @ApiOperation({ summary: 'List candidate invitations and assessment attempts' })
  async getMyAssessments(@CurrentUser() user: AuthenticatedUser) {
    return this.candidateService.listCandidateAssessmentsAndAttempts(user);
  }

  @Get('candidates/me/invitations')
  @ApiOperation({ summary: 'List assessment invitations for the signed-in candidate' })
  async getMyInvitations(@CurrentUser() user: AuthenticatedUser) {
    return this.candidateService.listCandidateInvitations(user);
  }

  // ==================== Invitations ====================

  @UseGuards(OrgMembershipGuard)
  @OrgRoles(UserRole.ORGANIZATION_ADMIN, UserRole.RECRUITER)
  @Post('organizations/:id/assessments/:assessmentId/invitations')
  @ApiOperation({ summary: 'Invite a candidate email to a published assessment' })
  async inviteCandidate(
    @Param('id') organizationId: string,
    @Param('assessmentId') assessmentId: string,
    @Body() dto: CreateAssessmentInvitationDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.candidateService.inviteCandidateToAssessment(
      organizationId,
      assessmentId,
      dto,
      user.id,
    );
  }

  @UseGuards(OrgMembershipGuard)
  @OrgRoles(UserRole.ORGANIZATION_ADMIN, UserRole.RECRUITER)
  @Get('organizations/:id/assessments/:assessmentId/invitations')
  @ApiOperation({ summary: 'List candidate invitations for an organization assessment' })
  async listOrgAssessmentInvitations(
    @Param('id') organizationId: string,
    @Param('assessmentId') assessmentId: string,
  ) {
    return this.candidateService.listAssessmentInvitationsForOrg(organizationId, assessmentId);
  }

  @Post('invitations/:invitationId/accept')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Accept a candidate assessment invitation' })
  async acceptInvitation(
    @Param('invitationId') invitationId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.candidateService.respondToInvitation(invitationId, user, 'accept');
  }

  @Post('invitations/:invitationId/decline')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Decline a candidate assessment invitation' })
  async declineInvitation(
    @Param('invitationId') invitationId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.candidateService.respondToInvitation(invitationId, user, 'decline');
  }

  // ==================== Assessment Delivery ====================

  @Get('candidate/assessments/:assessmentId/instructions')
  @ApiOperation({ summary: 'Read instructions for an eligible published assessment' })
  async getInstructions(
    @Param('assessmentId') assessmentId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.candidateService.getInstructions(assessmentId, user);
  }

  @Post('candidate/assessments/:assessmentId/start')
  @ApiOperation({ summary: 'Start or resume an eligible assessment attempt' })
  async startAttempt(
    @Param('assessmentId') assessmentId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.candidateService.startAttempt(assessmentId, user);
  }

  @Get('candidate/attempts/:attemptId')
  @ApiOperation({ summary: 'Get candidate attempt details' })
  async getAttempt(
    @Param('attemptId') attemptId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.candidateService.getAttempt(attemptId, user.id);
  }

  @Get('candidate/attempts/:attemptId/questions')
  @ApiOperation({ summary: 'Get sanitized questions and saved answers for an attempt' })
  async getAttemptQuestions(
    @Param('attemptId') attemptId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.candidateService.getAttemptQuestions(attemptId, user.id);
  }

  @Throttle({ default: { limit: 180, ttl: 60_000 } })
  @Put('candidate/attempts/:attemptId/answers/:questionId')
  @ApiOperation({ summary: 'Autosave a candidate answer with optimistic version checking' })
  async saveAnswer(
    @Param('attemptId') attemptId: string,
    @Param('questionId') questionId: string,
    @Body() dto: SaveCandidateAnswerDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.candidateService.saveAnswer(attemptId, questionId, dto, user.id);
  }

  @Throttle({ default: { limit: 180, ttl: 60_000 } })
  @Post('candidate/attempts/:attemptId/flag/:questionId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Toggle mark-for-review flag on a question' })
  async toggleFlag(
    @Param('attemptId') attemptId: string,
    @Param('questionId') questionId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.candidateService.toggleFlag(attemptId, questionId, user.id);
  }

  @Post('candidate/attempts/:attemptId/submit')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Idempotently submit an in-progress assessment attempt' })
  async submitAttempt(
    @Param('attemptId') attemptId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.candidateService.submitAttempt(attemptId, user.id);
  }

  @Get('candidate/attempts/:attemptId/status')
  @ApiOperation({ summary: 'Poll server-authoritative attempt status and remaining time' })
  async getAttemptStatus(
    @Param('attemptId') attemptId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.candidateService.getAttemptStatus(attemptId, user.id);
  }
}

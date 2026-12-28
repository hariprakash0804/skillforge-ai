import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AssessmentAttempt,
  AssessmentInvitationStatus,
  AssessmentStatus,
  AttemptStatus,
  CandidateAnswer,
  CandidateProfile,
  FileScanStatus,
  Prisma,
  QuestionType,
} from '@prisma/client';
import { createHash } from 'node:crypto';
import type {
  AssessmentInvitationItem,
  AssessmentSummary,
  CandidateAnswerItem,
  CandidateAttemptSummary,
  CandidateProfileSummary,
} from '@skillforge/shared-types';
import { AuditService } from '../audit/audit.service';
import type { AuthenticatedUser } from '../auth/auth.types';
import { EmailService } from '../email/email.service';
import { PrismaService } from '../prisma/prisma.service';
import { QuestionsService } from '../questions/questions.service';
import { validateUploadedDocument } from '../storage/file-security';
import { StorageService } from '../storage/storage.service';
import type { DownloadDescriptor, MalwareScanStatus } from '../storage/storage.types';
import type {
  CreateAssessmentInvitationDto,
  SaveCandidateAnswerDto,
  UpdateCandidateProfileDto,
  UploadResumeMetadataDto,
} from './dto/candidate.dto';

export interface UploadedBinaryFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

const ALLOWED_RESUME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

@Injectable()
export class CandidateService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly questionsService: QuestionsService,
    private readonly auditService: AuditService,
    private readonly emailService: EmailService,
    private readonly storageService: StorageService,
  ) {}

  // ==================== Candidate Profile ====================

  async getOrCreateProfile(userId: string): Promise<CandidateProfileSummary> {
    let profile = await this.prisma.candidateProfile.findUnique({ where: { userId } });
    if (!profile) {
      profile = await this.prisma.candidateProfile.create({ data: { userId } });
    }
    return this.mapProfile(profile);
  }

  async updateProfile(
    userId: string,
    dto: UpdateCandidateProfileDto,
  ): Promise<CandidateProfileSummary> {
    const profile = await this.prisma.candidateProfile.upsert({
      where: { userId },
      create: {
        userId,
        headline: dto.headline?.trim() || null,
        bio: dto.bio?.trim() || null,
        phone: dto.phone?.trim() || null,
        location: dto.location?.trim() || null,
        portfolioUrl: dto.portfolioUrl?.trim() || null,
        linkedinUrl: dto.linkedinUrl?.trim() || null,
        githubUrl: dto.githubUrl?.trim() || null,
        skills: (dto.skills ?? []) as Prisma.InputJsonValue,
        education: (dto.education ?? []) as Prisma.InputJsonValue,
        experience: (dto.experience ?? []) as Prisma.InputJsonValue,
      },
      update: {
        ...(dto.headline !== undefined ? { headline: dto.headline.trim() || null } : {}),
        ...(dto.bio !== undefined ? { bio: dto.bio.trim() || null } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone.trim() || null } : {}),
        ...(dto.location !== undefined ? { location: dto.location.trim() || null } : {}),
        ...(dto.portfolioUrl !== undefined
          ? { portfolioUrl: dto.portfolioUrl.trim() || null }
          : {}),
        ...(dto.linkedinUrl !== undefined ? { linkedinUrl: dto.linkedinUrl.trim() || null } : {}),
        ...(dto.githubUrl !== undefined ? { githubUrl: dto.githubUrl.trim() || null } : {}),
        ...(dto.skills !== undefined ? { skills: dto.skills as Prisma.InputJsonValue } : {}),
        ...(dto.education !== undefined
          ? { education: dto.education as Prisma.InputJsonValue }
          : {}),
        ...(dto.experience !== undefined
          ? { experience: dto.experience as Prisma.InputJsonValue }
          : {}),
      },
    });

    return this.mapProfile(profile);
  }

  async uploadResumeFile(
    userId: string,
    file: UploadedBinaryFile | undefined,
  ): Promise<{
    profile: CandidateProfileSummary;
    file: {
      id: string;
      safeFileName: string;
      contentType: string;
      sizeBytes: number;
      scanStatus: FileScanStatus;
      quarantined: boolean;
      scannedAt: string | null;
      createdAt: string;
    };
    deduplicated: boolean;
  }> {
    if (!file || !file.buffer || file.buffer.length === 0) {
      throw new BadRequestException('A PDF, DOC, or DOCX resume file is required');
    }

    const validated = validateUploadedDocument({
      content: file.buffer,
      fileName: file.originalname,
      declaredMimeType: file.mimetype,
    });
    const sha256 = createHash('sha256').update(file.buffer).digest('hex');

    // Duplicate upload handling: reuse an existing active clean file for the same candidate
    const existingDuplicate = await this.prisma.storedFile.findFirst({
      where: {
        ownerId: userId,
        namespace: 'resumes',
        sha256,
        deletedAt: null,
        quarantined: false,
        scanStatus: { in: [FileScanStatus.CLEAN, FileScanStatus.SKIPPED_DEV] },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (existingDuplicate) {
      const profile = await this.prisma.candidateProfile.upsert({
        where: { userId },
        create: {
          userId,
          resumeFileId: existingDuplicate.id,
          resumeUrl: '/api/v1/candidates/me/resume/download',
        },
        update: {
          resumeFileId: existingDuplicate.id,
          resumeUrl: '/api/v1/candidates/me/resume/download',
        },
      });

      await this.auditService.record({
        actorId: userId,
        action: 'CANDIDATE_RESUME_DUPLICATE_REUSED',
        entityType: 'StoredFile',
        entityId: existingDuplicate.id,
        metadata: {
          sizeBytes: existingDuplicate.sizeBytes,
          contentType: existingDuplicate.contentType,
          scanStatus: existingDuplicate.scanStatus,
        },
      });

      return {
        profile: this.mapProfile(profile),
        file: this.mapStoredFile(existingDuplicate),
        deduplicated: true,
      };
    }

    const usageAgg = await this.prisma.storedFile.aggregate({
      where: { deletedAt: null },
      _sum: { sizeBytes: true },
    });
    this.storageService.assertUploadQuota(usageAgg._sum.sizeBytes ?? 0, file.buffer.length);

    let stored;
    try {
      stored = await this.storageService.storePrivateDocument({
        namespace: 'resumes',
        ownerId: userId,
        fileName: validated.safeFileName,
        declaredMimeType: validated.verifiedMimeType,
        content: file.buffer,
      });
    } catch (error) {
      await this.auditService.record({
        actorId: userId,
        action:
          error instanceof BadRequestException
            ? 'CANDIDATE_RESUME_REJECTED_MALWARE'
            : 'CANDIDATE_RESUME_SCAN_FAILED',
        entityType: 'CandidateProfile',
        entityId: userId,
        metadata: {
          safeFileName: validated.safeFileName,
          contentType: validated.verifiedMimeType,
          sizeBytes: file.buffer.length,
        },
      });
      throw error;
    }

    const mappedScanStatus: FileScanStatus =
      stored.scanStatus === 'CLEAN'
        ? FileScanStatus.CLEAN
        : stored.scanStatus === 'SKIPPED_DEV'
          ? FileScanStatus.SKIPPED_DEV
          : FileScanStatus.FAILED;

    const now = new Date();
    const { createdFile, updatedProfile, previousObjectKey } = await this.prisma.$transaction(
      async (tx) => {
        const previousProfile = await tx.candidateProfile.findUnique({
          where: { userId },
          include: { resumeFile: true },
        });

        const fileRecord = await tx.storedFile.create({
          data: {
            namespace: 'resumes',
            ownerId: userId,
            provider: stored.provider,
            objectKey: stored.objectKey,
            safeFileName: stored.safeFileName,
            contentType: stored.contentType,
            sizeBytes: stored.sizeBytes,
            sha256: stored.sha256,
            scanStatus: mappedScanStatus,
            quarantined: false,
            scannedAt: mappedScanStatus === FileScanStatus.CLEAN ? now : null,
          },
        });

        const prof = await tx.candidateProfile.upsert({
          where: { userId },
          create: {
            userId,
            resumeFileId: fileRecord.id,
            resumeUrl: '/api/v1/candidates/me/resume/download',
          },
          update: {
            resumeFileId: fileRecord.id,
            resumeUrl: '/api/v1/candidates/me/resume/download',
          },
        });

        let oldKey: string | null = null;
        if (
          previousProfile?.resumeFile &&
          previousProfile.resumeFile.id !== fileRecord.id &&
          !previousProfile.resumeFile.deletedAt
        ) {
          await tx.storedFile.update({
            where: { id: previousProfile.resumeFile.id },
            data: { deletedAt: now },
          });
          oldKey = previousProfile.resumeFile.objectKey;
        }

        await this.auditService.record(
          {
            actorId: userId,
            action: 'CANDIDATE_RESUME_UPLOADED',
            entityType: 'StoredFile',
            entityId: fileRecord.id,
            metadata: {
              provider: fileRecord.provider,
              safeFileName: fileRecord.safeFileName,
              contentType: fileRecord.contentType,
              sizeBytes: fileRecord.sizeBytes,
              scanStatus: fileRecord.scanStatus,
            },
          },
          tx,
        );

        return { createdFile: fileRecord, updatedProfile: prof, previousObjectKey: oldKey };
      },
    );

    if (previousObjectKey) {
      await this.storageService.deletePrivateObject(previousObjectKey).catch(() => undefined);
    }

    return {
      profile: this.mapProfile(updatedProfile),
      file: this.mapStoredFile(createdFile),
      deduplicated: false,
    };
  }

  async getResumeStatus(userId: string) {
    const profile = await this.prisma.candidateProfile.findUnique({
      where: { userId },
      include: { resumeFile: true },
    });
    if (!profile?.resumeFile || profile.resumeFile.deletedAt) {
      return null;
    }
    return this.mapStoredFile(profile.resumeFile);
  }

  async downloadMyResume(userId: string): Promise<DownloadDescriptor> {
    const profile = await this.prisma.candidateProfile.findUnique({
      where: { userId },
      include: { resumeFile: true },
    });
    const file = profile?.resumeFile;
    if (!file || file.deletedAt) {
      throw new NotFoundException('No uploaded resume file found');
    }

    const descriptor = await this.storageService.getDownloadDescriptor({
      objectKey: file.objectKey,
      safeFileName: file.safeFileName,
      contentType: file.contentType,
      scanStatus: file.scanStatus as MalwareScanStatus,
    });

    await this.auditService.record({
      actorId: userId,
      action: 'CANDIDATE_RESUME_DOWNLOADED',
      entityType: 'StoredFile',
      entityId: file.id,
      metadata: { mode: descriptor.mode, contentType: file.contentType },
    });

    return descriptor;
  }

  async downloadCandidateResumeForOrg(
    organizationId: string,
    candidateId: string,
    actorId: string,
  ): Promise<DownloadDescriptor> {
    // Enforce strict tenant isolation: org may only access resumes of candidates invited
    // to or attempting one of this organization's assessments.
    const candidateUser = await this.prisma.user.findUnique({
      where: { id: candidateId },
      select: { id: true, email: true },
    });
    if (!candidateUser) {
      throw new NotFoundException('Candidate not found');
    }

    const [invitation, attempt] = await Promise.all([
      this.prisma.assessmentInvitation.findFirst({
        where: {
          assessment: { organizationId },
          OR: [{ candidateId }, { email: candidateUser.email }],
        },
        select: { id: true },
      }),
      this.prisma.assessmentAttempt.findFirst({
        where: {
          candidateId,
          assessment: { organizationId },
        },
        select: { id: true },
      }),
    ]);

    if (!invitation && !attempt) {
      throw new ForbiddenException(
        'Candidate does not belong to an assessment in this organization',
      );
    }

    const profile = await this.prisma.candidateProfile.findUnique({
      where: { userId: candidateId },
      include: { resumeFile: true },
    });
    const file = profile?.resumeFile;
    if (!file || file.deletedAt) {
      throw new NotFoundException('Candidate has no uploaded resume file');
    }

    const descriptor = await this.storageService.getDownloadDescriptor({
      objectKey: file.objectKey,
      safeFileName: file.safeFileName,
      contentType: file.contentType,
      scanStatus: file.scanStatus as MalwareScanStatus,
    });

    await this.auditService.record({
      organizationId,
      actorId,
      action: 'ORG_CANDIDATE_RESUME_DOWNLOADED',
      entityType: 'StoredFile',
      entityId: file.id,
      metadata: {
        candidateId,
        mode: descriptor.mode,
        contentType: file.contentType,
      },
    });

    return descriptor;
  }

  /**
   * @deprecated Use multipart binary upload (uploadResumeFile) via POST /candidates/me/resume.
   */
  async recordResumeUpload(
    userId: string,
    dto: UploadResumeMetadataDto,
  ): Promise<{ profile: CandidateProfileSummary; note: string }> {
    if (!ALLOWED_RESUME_TYPES.has(dto.contentType)) {
      throw new BadRequestException('Only PDF, DOC, and DOCX resume files are allowed');
    }

    const safeFileName = dto.fileName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120);
    const devResumePath = `dev-storage://resumes/${userId}/${Date.now()}-${safeFileName}`;

    const profile = await this.prisma.candidateProfile.upsert({
      where: { userId },
      create: { userId, resumeUrl: devResumePath },
      update: { resumeUrl: devResumePath },
    });

    await this.auditService.record({
      actorId: userId,
      action: 'CANDIDATE_RESUME_METADATA_RECORDED',
      entityType: 'CandidateProfile',
      entityId: profile.id,
      metadata: { safeFileName, contentType: dto.contentType, sizeBytes: dto.sizeBytes },
    });

    return {
      profile: this.mapProfile(profile),
      note: 'Legacy metadata-only endpoint used; send multipart/form-data to POST /api/v1/candidates/me/resume for validated private storage.',
    };
  }

  async deleteResume(userId: string): Promise<CandidateProfileSummary> {
    const existingProfile = await this.prisma.candidateProfile.findUnique({
      where: { userId },
      include: { resumeFile: true },
    });

    const objectKeyToDelete =
      existingProfile?.resumeFile && !existingProfile.resumeFile.deletedAt
        ? existingProfile.resumeFile.objectKey
        : null;

    const profile = await this.prisma.$transaction(async (tx) => {
      if (existingProfile?.resumeFile && !existingProfile.resumeFile.deletedAt) {
        await tx.storedFile.update({
          where: { id: existingProfile.resumeFile.id },
          data: { deletedAt: new Date() },
        });
        await this.auditService.record(
          {
            actorId: userId,
            action: 'CANDIDATE_RESUME_DELETED',
            entityType: 'StoredFile',
            entityId: existingProfile.resumeFile.id,
          },
          tx,
        );
      }

      return tx.candidateProfile.upsert({
        where: { userId },
        create: { userId, resumeUrl: null, resumeFileId: null },
        update: { resumeUrl: null, resumeFileId: null },
      });
    });

    if (objectKeyToDelete) {
      await this.storageService.deletePrivateObject(objectKeyToDelete).catch(() => undefined);
    }

    return this.mapProfile(profile);
  }

  private mapStoredFile(file: {
    id: string;
    safeFileName: string;
    contentType: string;
    sizeBytes: number;
    scanStatus: FileScanStatus;
    quarantined: boolean;
    scannedAt: Date | null;
    createdAt: Date;
  }) {
    return {
      id: file.id,
      safeFileName: file.safeFileName,
      contentType: file.contentType,
      sizeBytes: file.sizeBytes,
      scanStatus: file.scanStatus,
      quarantined: file.quarantined,
      scannedAt: file.scannedAt?.toISOString() ?? null,
      createdAt: file.createdAt.toISOString(),
    };
  }

  // ==================== Assessment Invitations ====================

  async inviteCandidateToAssessment(
    organizationId: string,
    assessmentId: string,
    dto: CreateAssessmentInvitationDto,
    actorId: string,
  ): Promise<AssessmentInvitationItem> {
    const assessment = await this.prisma.assessment.findFirst({
      where: { id: assessmentId, organizationId },
    });
    if (!assessment) {
      throw new NotFoundException('Assessment not found');
    }
    if (assessment.status !== AssessmentStatus.PUBLISHED) {
      throw new BadRequestException('Only PUBLISHED assessments can accept candidate invitations');
    }

    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.assessmentInvitation.findUnique({
      where: { assessmentId_email: { assessmentId, email } },
    });

    if (
      existing &&
      (existing.status === AssessmentInvitationStatus.PENDING ||
        existing.status === AssessmentInvitationStatus.ACCEPTED)
    ) {
      throw new ConflictException('This candidate has already been invited to this assessment');
    }

    const candidateUser = await this.prisma.user.findUnique({ where: { email } });
    const now = new Date();
    const expiresAt = new Date(now.getTime() + (dto.expiresInDays ?? 7) * 24 * 60 * 60 * 1000);

    const invitation = await this.prisma.$transaction(async (tx) => {
      const saved = existing
        ? await tx.assessmentInvitation.update({
            where: { id: existing.id },
            data: {
              candidateId: candidateUser?.id ?? null,
              status: AssessmentInvitationStatus.PENDING,
              invitedAt: now,
              expiresAt,
              acceptedAt: null,
              revokedAt: null,
              invitedById: actorId,
            },
          })
        : await tx.assessmentInvitation.create({
            data: {
              assessmentId,
              candidateId: candidateUser?.id ?? null,
              email,
              status: AssessmentInvitationStatus.PENDING,
              invitedAt: now,
              expiresAt,
              invitedById: actorId,
            },
          });

      await this.auditService.record(
        {
          organizationId,
          actorId,
          action: 'CANDIDATE_INVITED_TO_ASSESSMENT',
          entityType: 'AssessmentInvitation',
          entityId: saved.id,
          metadata: { assessmentId, email, expiresAt: expiresAt.toISOString() },
        },
        tx,
      );

      return saved;
    });

    const org = await this.prisma.organization?.findUnique?.({
      where: { id: organizationId },
      select: { name: true },
    });

    await this.emailService.sendAssessmentInvitation({
      to: email,
      assessmentTitle: assessment.title,
      organizationName: org?.name ?? 'SkillForge Organization',
      expiresAtIso: expiresAt.toISOString(),
      invitationId: invitation.id,
    });

    return this.mapInvitation(invitation);
  }

  async listAssessmentInvitationsForOrg(
    organizationId: string,
    assessmentId: string,
  ): Promise<AssessmentInvitationItem[]> {
    const assessment = await this.prisma.assessment.findFirst({
      where: { id: assessmentId, organizationId },
      select: { id: true },
    });
    if (!assessment) {
      throw new NotFoundException('Assessment not found');
    }

    const rows = await this.prisma.assessmentInvitation.findMany({
      where: { assessmentId },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((r) => this.mapInvitation(r));
  }

  async listCandidateInvitations(user: AuthenticatedUser): Promise<AssessmentInvitationItem[]> {
    const rows = await this.prisma.assessmentInvitation.findMany({
      where: {
        OR: [{ candidateId: user.id }, { email: user.email.toLowerCase() }],
      },
      include: {
        assessment: {
          include: {
            organization: { select: { name: true } },
          },
        },
      },
      orderBy: { invitedAt: 'desc' },
    });

    return rows.map((row) => ({
      ...this.mapInvitation(row),
      assessment: {
        id: row.assessment.id,
        title: row.assessment.title,
        description: row.assessment.description,
        durationMinutes: row.assessment.durationMinutes,
        totalMarks: row.assessment.totalMarks,
        passingMarks: row.assessment.passingMarks,
        status: row.assessment.status as AssessmentSummary['status'],
        organizationName: row.assessment.organization.name,
      },
    }));
  }

  async respondToInvitation(
    invitationId: string,
    user: AuthenticatedUser,
    action: 'accept' | 'decline',
  ): Promise<AssessmentInvitationItem> {
    const invitation = await this.prisma.assessmentInvitation.findUnique({
      where: { id: invitationId },
    });
    if (!invitation) {
      throw new NotFoundException('Invitation not found');
    }
    if (
      invitation.candidateId !== user.id &&
      invitation.email.toLowerCase() !== user.email.toLowerCase()
    ) {
      throw new ForbiddenException('You do not have access to this invitation');
    }
    if (invitation.status === AssessmentInvitationStatus.REVOKED) {
      throw new BadRequestException('This invitation has been revoked');
    }
    if (invitation.expiresAt <= new Date()) {
      await this.prisma.assessmentInvitation.update({
        where: { id: invitation.id },
        data: { status: AssessmentInvitationStatus.EXPIRED },
      });
      throw new BadRequestException('This invitation has expired');
    }
    if (invitation.status !== AssessmentInvitationStatus.PENDING) {
      throw new BadRequestException(`Invitation is already ${invitation.status}`);
    }

    const updated = await this.prisma.assessmentInvitation.update({
      where: { id: invitation.id },
      data: {
        candidateId: user.id,
        status:
          action === 'accept'
            ? AssessmentInvitationStatus.ACCEPTED
            : AssessmentInvitationStatus.DECLINED,
        acceptedAt: action === 'accept' ? new Date() : null,
      },
    });

    return this.mapInvitation(updated);
  }

  async listCandidateAssessmentsAndAttempts(user: AuthenticatedUser): Promise<{
    invitations: AssessmentInvitationItem[];
    attempts: CandidateAttemptSummary[];
  }> {
    const [invitations, attempts] = await Promise.all([
      this.listCandidateInvitations(user),
      this.prisma.assessmentAttempt.findMany({
        where: { candidateId: user.id },
        include: { assessment: { select: { title: true, instructions: true, allowBackNavigation: true } } },
        orderBy: { startedAt: 'desc' },
      }),
    ]);

    return {
      invitations,
      attempts: attempts.map((a) => this.mapAttempt(a, a.assessment.title, a.assessment.instructions, a.assessment.allowBackNavigation)),
    };
  }

  // ==================== Assessment Delivery ====================

  async getInstructions(assessmentId: string, user: AuthenticatedUser) {
    const { assessment, invitation } = await this.verifyEligibility(assessmentId, user);
    return {
      assessmentId: assessment.id,
      title: assessment.title,
      description: assessment.description,
      instructions: assessment.instructions,
      durationMinutes: assessment.durationMinutes,
      totalMarks: assessment.totalMarks,
      passingMarks: assessment.passingMarks,
      maxAttempts: assessment.maxAttempts,
      allowBackNavigation: assessment.allowBackNavigation,
      startsAt: assessment.startsAt?.toISOString() ?? null,
      endsAt: assessment.endsAt?.toISOString() ?? null,
      invitationId: invitation.id,
    };
  }

  async startAttempt(
    assessmentId: string,
    user: AuthenticatedUser,
  ): Promise<CandidateAttemptSummary> {
    const { assessment, invitation } = await this.verifyEligibility(assessmentId, user);
    const now = new Date();

    if (assessment.startsAt && assessment.startsAt > now) {
      throw new BadRequestException('This assessment has not started yet');
    }
    if (assessment.endsAt && assessment.endsAt < now) {
      throw new BadRequestException('This assessment availability window has closed');
    }

    const attempt = await this.prisma.$transaction(async (tx) => {
      const existingAttempts = await tx.assessmentAttempt.findMany({
        where: { assessmentId, candidateId: user.id },
        orderBy: { startedAt: 'desc' },
      });

      const active = existingAttempts.find(
        (a) => a.status === AttemptStatus.IN_PROGRESS && a.expiresAt > now,
      );
      if (active) {
        return active;
      }

      if (existingAttempts.length >= assessment.maxAttempts) {
        throw new BadRequestException(
          `Maximum attempt limit (${assessment.maxAttempts}) has been reached`,
        );
      }

      // Build sanitized snapshot with zero answer keys, explanations, or hidden test cases
      const sanitizedQuestions = assessment.questions.map((link) => ({
        questionId: link.questionId,
        sectionId: link.sectionId,
        order: link.order,
        marks: link.marksOverride ?? link.question.marks,
        question: this.questionsService.mapQuestion(link.question, false),
      }));

      const durationSeconds = assessment.durationMinutes * 60;
      const expiresAt = new Date(now.getTime() + durationSeconds * 1000);

      if (invitation.status === AssessmentInvitationStatus.PENDING) {
        await tx.assessmentInvitation.update({
          where: { id: invitation.id },
          data: {
            candidateId: user.id,
            status: AssessmentInvitationStatus.ACCEPTED,
            acceptedAt: now,
          },
        });
      }

      return tx.assessmentAttempt.create({
        data: {
          assessmentId,
          candidateId: user.id,
          invitationId: invitation.id,
          assessmentVersion: 1,
          status: AttemptStatus.IN_PROGRESS,
          startedAt: now,
          expiresAt,
          durationSeconds,
          totalMarks: assessment.totalMarks,
          snapshot: {
            title: assessment.title,
            instructions: assessment.instructions,
            allowBackNavigation: assessment.allowBackNavigation,
            questions: sanitizedQuestions,
          } as unknown as Prisma.InputJsonValue,
        },
      });
    });

    return this.mapAttempt(
      attempt,
      assessment.title,
      assessment.instructions,
      assessment.allowBackNavigation,
    );
  }

  async getAttempt(attemptId: string, userId: string): Promise<CandidateAttemptSummary> {
    const attempt = await this.getOwnedAttemptWithExpiryCheck(attemptId, userId);
    const snap = attempt.snapshot as {
      title?: string;
      instructions?: string | null;
      allowBackNavigation?: boolean;
    } | null;

    return this.mapAttempt(
      attempt,
      snap?.title,
      snap?.instructions ?? null,
      snap?.allowBackNavigation,
    );
  }

  async getAttemptQuestions(attemptId: string, userId: string) {
    const attempt = await this.getOwnedAttemptWithExpiryCheck(attemptId, userId);
    const answers = await this.prisma.candidateAnswer.findMany({
      where: { attemptId },
    });

    const snap = attempt.snapshot as { questions?: unknown[] } | null;

    return {
      attempt: this.mapAttempt(attempt),
      questions: snap?.questions ?? [],
      answers: answers.map((a) => this.mapAnswer(a)),
    };
  }

  async saveAnswer(
    attemptId: string,
    questionId: string,
    dto: SaveCandidateAnswerDto,
    userId: string,
  ): Promise<CandidateAnswerItem> {
    const attempt = await this.getOwnedAttemptWithExpiryCheck(attemptId, userId);
    if (attempt.status !== AttemptStatus.IN_PROGRESS) {
      throw new BadRequestException(`Cannot save answers when attempt status is ${attempt.status}`);
    }

    const snap = attempt.snapshot as {
      questions?: Array<{ questionId: string; question: { type: QuestionType } }>;
    } | null;
    const entry = snap?.questions?.find((q) => q.questionId === questionId);
    if (!entry) {
      throw new NotFoundException('Question is not part of this assessment attempt');
    }

    this.validateAnswerFormat(entry.question.type, dto.answer);

    const existing = await this.prisma.candidateAnswer.findUnique({
      where: { attemptId_questionId: { attemptId, questionId } },
    });

    if (existing && dto.clientVersion !== undefined && dto.clientVersion < existing.clientVersion) {
      throw new ConflictException(
        'A newer answer version is already saved on the server',
      );
    }

    const now = new Date();
    const saved = existing
      ? await this.prisma.candidateAnswer.update({
          where: { id: existing.id },
          data: {
            answer: dto.answer as Prisma.InputJsonValue,
            clientVersion: existing.clientVersion + 1,
            savedAt: now,
          },
        })
      : await this.prisma.candidateAnswer.create({
          data: {
            attemptId,
            questionId,
            answer: dto.answer as Prisma.InputJsonValue,
            clientVersion: 1,
            savedAt: now,
          },
        });

    return this.mapAnswer(saved);
  }

  async toggleFlag(
    attemptId: string,
    questionId: string,
    userId: string,
  ): Promise<CandidateAnswerItem> {
    const attempt = await this.getOwnedAttemptWithExpiryCheck(attemptId, userId);
    if (attempt.status !== AttemptStatus.IN_PROGRESS) {
      throw new BadRequestException('Cannot flag questions after attempt completion');
    }

    const existing = await this.prisma.candidateAnswer.findUnique({
      where: { attemptId_questionId: { attemptId, questionId } },
    });

    const saved = existing
      ? await this.prisma.candidateAnswer.update({
          where: { id: existing.id },
          data: { isFlagged: !existing.isFlagged },
        })
      : await this.prisma.candidateAnswer.create({
          data: {
            attemptId,
            questionId,
            answer: {} as Prisma.InputJsonValue,
            isFlagged: true,
            clientVersion: 1,
          },
        });

    return this.mapAnswer(saved);
  }

  async submitAttempt(attemptId: string, userId: string): Promise<CandidateAttemptSummary> {
    const attempt = await this.getOwnedAttemptWithExpiryCheck(attemptId, userId);

    // Idempotent submission
    if (
      attempt.status === AttemptStatus.SUBMITTED ||
      attempt.status === AttemptStatus.EVALUATING ||
      attempt.status === AttemptStatus.EVALUATED
    ) {
      return this.mapAttempt(attempt);
    }

    const now = new Date();
    const submitted = await this.prisma.$transaction(async (tx) => {
      await tx.candidateAnswer.updateMany({
        where: { attemptId },
        data: { submittedAt: now },
      });

      return tx.assessmentAttempt.update({
        where: { id: attemptId },
        data: {
          status: AttemptStatus.SUBMITTED,
          submittedAt: now,
        },
      });
    });

    return this.mapAttempt(submitted);
  }

  async getAttemptStatus(attemptId: string, userId: string) {
    const attempt = await this.getOwnedAttemptWithExpiryCheck(attemptId, userId);
    const remainingSeconds = Math.max(
      0,
      Math.floor((attempt.expiresAt.getTime() - Date.now()) / 1000),
    );
    return {
      attemptId: attempt.id,
      status: attempt.status,
      expiresAt: attempt.expiresAt.toISOString(),
      remainingSeconds,
      submittedAt: attempt.submittedAt?.toISOString() ?? null,
    };
  }

  // ==================== Helpers ====================

  private async verifyEligibility(assessmentId: string, user: AuthenticatedUser) {
    const assessment = await this.prisma.assessment.findUnique({
      where: { id: assessmentId },
      include: {
        questions: {
          orderBy: { order: 'asc' },
          include: {
            question: {
              include: {
                options: { orderBy: { order: 'asc' } },
                testCases: { orderBy: { order: 'asc' } },
              },
            },
          },
        },
      },
    });
    if (!assessment || assessment.status !== AssessmentStatus.PUBLISHED) {
      throw new NotFoundException('Published assessment not found');
    }

    const invitation = await this.prisma.assessmentInvitation.findFirst({
      where: {
        assessmentId,
        OR: [{ candidateId: user.id }, { email: user.email.toLowerCase() }],
      },
    });

    if (!invitation) {
      throw new ForbiddenException('You are not invited to this assessment');
    }
    if (
      invitation.status === AssessmentInvitationStatus.REVOKED ||
      invitation.status === AssessmentInvitationStatus.DECLINED
    ) {
      throw new ForbiddenException(`Your invitation is ${invitation.status}`);
    }
    if (invitation.expiresAt <= new Date()) {
      throw new BadRequestException('Your invitation has expired');
    }

    return { assessment, invitation };
  }

  private async getOwnedAttemptWithExpiryCheck(
    attemptId: string,
    userId: string,
  ): Promise<AssessmentAttempt> {
    const attempt = await this.prisma.assessmentAttempt.findUnique({
      where: { id: attemptId },
    });
    if (!attempt) {
      throw new NotFoundException('Assessment attempt not found');
    }
    if (attempt.candidateId !== userId) {
      throw new ForbiddenException('You do not have access to this assessment attempt');
    }

    if (attempt.status === AttemptStatus.IN_PROGRESS && attempt.expiresAt <= new Date()) {
      return this.prisma.assessmentAttempt.update({
        where: { id: attempt.id },
        data: { status: AttemptStatus.EXPIRED },
      });
    }

    return attempt;
  }

  private validateAnswerFormat(type: QuestionType, answer: Record<string, unknown>): void {
    if (!answer || typeof answer !== 'object') {
      throw new BadRequestException('Answer payload must be a JSON object');
    }

    if (type === QuestionType.MCQ_SINGLE && answer.selectedOptionOrder !== undefined) {
      if (typeof answer.selectedOptionOrder !== 'number') {
        throw new BadRequestException('MCQ_SINGLE answer requires numeric selectedOptionOrder');
      }
    }
    if (type === QuestionType.MCQ_MULTIPLE && answer.selectedOptionOrders !== undefined) {
      if (!Array.isArray(answer.selectedOptionOrders)) {
        throw new BadRequestException('MCQ_MULTIPLE answer requires array selectedOptionOrders');
      }
    }
    if (type === QuestionType.TRUE_FALSE && answer.value !== undefined) {
      if (typeof answer.value !== 'boolean') {
        throw new BadRequestException('TRUE_FALSE answer requires boolean value');
      }
    }
    if (type === QuestionType.SHORT_ANSWER && answer.text !== undefined) {
      if (typeof answer.text !== 'string') {
        throw new BadRequestException('SHORT_ANSWER answer requires string text');
      }
    }
    if (type === QuestionType.CODING && answer.code !== undefined) {
      if (typeof answer.code !== 'string') {
        throw new BadRequestException('CODING answer requires string code');
      }
    }
  }

  private mapProfile(profile: CandidateProfile): CandidateProfileSummary {
    return {
      id: profile.id,
      userId: profile.userId,
      headline: profile.headline,
      bio: profile.bio,
      phone: profile.phone,
      location: profile.location,
      resumeUrl: profile.resumeUrl,
      portfolioUrl: profile.portfolioUrl,
      linkedinUrl: profile.linkedinUrl,
      githubUrl: profile.githubUrl,
      skills: Array.isArray(profile.skills) ? (profile.skills as string[]) : [],
      education: Array.isArray(profile.education)
        ? (profile.education as CandidateProfileSummary['education'])
        : [],
      experience: Array.isArray(profile.experience)
        ? (profile.experience as CandidateProfileSummary['experience'])
        : [],
      createdAt: profile.createdAt.toISOString(),
      updatedAt: profile.updatedAt.toISOString(),
    };
  }

  private mapInvitation(inv: {
    id: string;
    assessmentId: string;
    candidateId: string | null;
    email: string;
    status: string;
    invitedAt: Date;
    expiresAt: Date;
    acceptedAt: Date | null;
    revokedAt: Date | null;
  }): AssessmentInvitationItem {
    return {
      id: inv.id,
      assessmentId: inv.assessmentId,
      candidateId: inv.candidateId,
      email: inv.email,
      status: inv.status as AssessmentInvitationItem['status'],
      invitedAt: inv.invitedAt.toISOString(),
      expiresAt: inv.expiresAt.toISOString(),
      acceptedAt: inv.acceptedAt?.toISOString() ?? null,
      revokedAt: inv.revokedAt?.toISOString() ?? null,
    };
  }

  private mapAttempt(
    attempt: AssessmentAttempt,
    assessmentTitle?: string,
    instructions?: string | null,
    allowBackNavigation?: boolean,
  ): CandidateAttemptSummary {
    const remainingSeconds =
      attempt.status === AttemptStatus.IN_PROGRESS
        ? Math.max(0, Math.floor((attempt.expiresAt.getTime() - Date.now()) / 1000))
        : 0;
    return {
      id: attempt.id,
      assessmentId: attempt.assessmentId,
      candidateId: attempt.candidateId,
      invitationId: attempt.invitationId,
      assessmentVersion: attempt.assessmentVersion,
      status: attempt.status as CandidateAttemptSummary['status'],
      startedAt: attempt.startedAt.toISOString(),
      submittedAt: attempt.submittedAt?.toISOString() ?? null,
      expiresAt: attempt.expiresAt.toISOString(),
      durationSeconds: attempt.durationSeconds,
      remainingSeconds,
      score: attempt.score,
      totalMarks: attempt.totalMarks,
      ...(assessmentTitle ? { assessmentTitle } : {}),
      ...(instructions !== undefined ? { instructions } : {}),
      ...(allowBackNavigation !== undefined ? { allowBackNavigation } : {}),
    };
  }

  private mapAnswer(answer: CandidateAnswer): CandidateAnswerItem {
    return {
      questionId: answer.questionId,
      answer: (answer.answer as Record<string, unknown>) ?? {},
      isFlagged: answer.isFlagged,
      clientVersion: answer.clientVersion,
      savedAt: answer.savedAt.toISOString(),
      submittedAt: answer.submittedAt?.toISOString() ?? null,
    };
  }
}

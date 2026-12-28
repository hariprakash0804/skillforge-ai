import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  assessmentInvitationTemplate,
  assessmentNotificationTemplate,
  emailVerificationTemplate,
  membershipNotificationTemplate,
  organizationInvitationTemplate,
  passwordResetTemplate,
} from './email-templates';
import type { EmailMessage, EmailProvider, EmailSendResult } from './email.types';
import { MockEmailProvider } from './mock-email.provider';
import { SmtpEmailProvider } from './smtp-email.provider';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const IDEMPOTENCY_TTL_MS = 15 * 60 * 1000;
const MAX_SEND_RETRIES = 2;

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly sentKeys = new Map<string, number>();

  constructor(
    private readonly configService: ConfigService,
    private readonly smtpProvider: SmtpEmailProvider,
    private readonly mockProvider: MockEmailProvider,
  ) {}

  getProviderStatus(): { provider: 'smtp' | 'mock'; configured: boolean } {
    const selected = this.resolveProvider();
    return {
      provider: selected.name,
      configured: selected.isConfigured(),
    };
  }

  /**
   * Constructs a safe absolute application URL using APP_PUBLIC_URL.
   * Rejects external URLs, protocol-relative URLs, and javascript: schemes.
   */
  buildSafeAppUrl(path: string, query?: Record<string, string>): string {
    const baseRaw = this.configService.get<string>('APP_PUBLIC_URL')?.trim() || 'http://localhost:3000';
    const base = new URL(baseRaw);
    if (base.protocol !== 'http:' && base.protocol !== 'https:') {
      throw new Error('APP_PUBLIC_URL must use http:// or https://');
    }

    if (!path.startsWith('/') || path.startsWith('//') || path.includes('://')) {
      throw new Error('Email action path must be a relative path starting with /');
    }

    const url = new URL(path, base.origin);
    if (url.origin !== base.origin) {
      throw new Error('Refusing to generate cross-origin email action URL');
    }
    if (query) {
      for (const [k, v] of Object.entries(query)) {
        url.searchParams.set(k, v);
      }
    }
    return url.toString();
  }

  async sendEmail(message: EmailMessage): Promise<EmailSendResult> {
    const recipient = message.to.trim().toLowerCase();
    if (!EMAIL_REGEX.test(recipient)) {
      return {
        status: 'FAILED',
        provider: this.resolveProvider().name,
        error: 'Invalid recipient email address',
      };
    }

    this.pruneExpiredKeys();
    if (message.idempotencyKey && this.sentKeys.has(message.idempotencyKey)) {
      return {
        status: 'SKIPPED_DUPLICATE',
        provider: this.resolveProvider().name,
      };
    }

    const provider = this.resolveProvider();
    let lastResult: EmailSendResult = {
      status: 'FAILED',
      provider: provider.name,
      error: 'Email send failed',
    };

    for (let attempt = 0; attempt <= MAX_SEND_RETRIES; attempt += 1) {
      lastResult = await provider.send({ ...message, to: recipient });
      if (lastResult.status !== 'FAILED') {
        if (message.idempotencyKey) {
          this.sentKeys.set(message.idempotencyKey, Date.now() + IDEMPOTENCY_TTL_MS);
        }
        return lastResult;
      }

      if (attempt < MAX_SEND_RETRIES && this.isRetryableError(lastResult.error)) {
        await new Promise((resolve) => setTimeout(resolve, 200 * Math.pow(2, attempt)));
        continue;
      }
      break;
    }

    this.logger.warn(
      `Email delivery ended with status=${lastResult.status} template=${message.template} provider=${lastResult.provider}`,
    );
    return lastResult;
  }

  async sendOrganizationInvitation(params: {
    to: string;
    organizationName: string;
    role: string;
    token: string;
    expiresAtIso: string;
    invitationId: string;
  }): Promise<EmailSendResult> {
    const acceptUrl = this.buildSafeAppUrl('/invitations/accept', { token: params.token });
    const rendered = organizationInvitationTemplate({
      organizationName: params.organizationName,
      role: params.role,
      acceptUrl,
      expiresAtIso: params.expiresAtIso,
    });
    return this.sendEmail({
      to: params.to,
      ...rendered,
      idempotencyKey: `org-invite:${params.invitationId}`,
    });
  }

  async sendAssessmentInvitation(params: {
    to: string;
    assessmentTitle: string;
    organizationName: string;
    expiresAtIso: string;
    invitationId: string;
  }): Promise<EmailSendResult> {
    const portalUrl = this.buildSafeAppUrl('/candidate/invitations');
    const rendered = assessmentInvitationTemplate({
      assessmentTitle: params.assessmentTitle,
      organizationName: params.organizationName,
      portalUrl,
      expiresAtIso: params.expiresAtIso,
    });
    return this.sendEmail({
      to: params.to,
      ...rendered,
      idempotencyKey: `assessment-invite:${params.invitationId}`,
    });
  }

  async sendPasswordReset(params: {
    to: string;
    token: string;
    expiresInMinutes: number;
    requestId: string;
  }): Promise<EmailSendResult> {
    const resetUrl = this.buildSafeAppUrl('/forgot-password', { token: params.token });
    const rendered = passwordResetTemplate({
      resetUrl,
      expiresInMinutes: params.expiresInMinutes,
    });
    return this.sendEmail({
      to: params.to,
      ...rendered,
      idempotencyKey: `password-reset:${params.requestId}`,
    });
  }

  async sendEmailVerification(params: {
    to: string;
    token: string;
    expiresInHours: number;
    userId: string;
    tokenId?: string;
  }): Promise<EmailSendResult> {
    const verifyUrl = this.buildSafeAppUrl('/login', { verifyToken: params.token });
    const rendered = emailVerificationTemplate({
      verifyUrl,
      expiresInHours: params.expiresInHours,
    });
    return this.sendEmail({
      to: params.to,
      ...rendered,
      idempotencyKey: `verify-email:${params.tokenId ?? params.userId}`,
    });
  }

  async sendAssessmentNotification(params: {
    to: string;
    heading: string;
    message: string;
    actionPath: string;
    actionLabel: string;
    idempotencyKey: string;
  }): Promise<EmailSendResult> {
    const actionUrl = this.buildSafeAppUrl(params.actionPath);
    const rendered = assessmentNotificationTemplate({
      heading: params.heading,
      message: params.message,
      actionUrl,
      actionLabel: params.actionLabel,
    });
    return this.sendEmail({
      to: params.to,
      ...rendered,
      idempotencyKey: params.idempotencyKey,
    });
  }

  async sendMembershipNotification(params: {
    to: string;
    organizationId: string;
    organizationName: string;
    eventDescription: string;
    idempotencyKey: string;
  }): Promise<EmailSendResult> {
    const workspaceUrl = this.buildSafeAppUrl(`/organizations/${params.organizationId}`);
    const rendered = membershipNotificationTemplate({
      organizationName: params.organizationName,
      eventDescription: params.eventDescription,
      workspaceUrl,
    });
    return this.sendEmail({
      to: params.to,
      ...rendered,
      idempotencyKey: params.idempotencyKey,
    });
  }

  private resolveProvider(): EmailProvider {
    const configured = this.configService.get<string>('EMAIL_PROVIDER')?.trim().toLowerCase();
    if (configured === 'smtp') {
      return this.smtpProvider;
    }
    return this.mockProvider;
  }

  private isRetryableError(error?: string): boolean {
    if (!error) return false;
    return /ECONNRESET|ETIMEDOUT|ECONNECTION|EAI_AGAIN|4\d\d|temporar/i.test(error);
  }

  private pruneExpiredKeys(): void {
    const now = Date.now();
    for (const [key, expiresAt] of this.sentKeys.entries()) {
      if (expiresAt <= now) {
        this.sentKeys.delete(key);
      }
    }
  }
}

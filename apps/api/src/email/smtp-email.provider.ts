import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';
import type { EmailMessage, EmailProvider, EmailSendResult } from './email.types';

/**
 * Production SMTP email provider powered by Nodemailer.
 * Works with any standards-compliant SMTP server (Brevo, Resend SMTP, Mailgun, AWS SES, Mailpit).
 * Reports ACCEPTED (not DELIVERED) when SMTP accepts a message for relay.
 */
@Injectable()
export class SmtpEmailProvider implements EmailProvider {
  readonly name = 'smtp' as const;
  private readonly logger = new Logger(SmtpEmailProvider.name);
  private transporter: Transporter | null = null;

  constructor(private readonly configService: ConfigService) {}

  isConfigured(): boolean {
    const host = this.configService.get<string>('SMTP_HOST')?.trim();
    const from = this.configService.get<string>('EMAIL_FROM_ADDRESS')?.trim();
    return Boolean(host && from);
  }

  async send(message: EmailMessage): Promise<EmailSendResult> {
    if (!this.isConfigured()) {
      return {
        status: 'FAILED',
        provider: 'smtp',
        error: 'SMTP provider is not configured (missing SMTP_HOST or EMAIL_FROM_ADDRESS)',
      };
    }

    const fromAddress = this.configService.get<string>('EMAIL_FROM_ADDRESS')!.trim();
    const fromName = this.configService.get<string>('EMAIL_FROM_NAME')?.trim() || 'SkillForge AI';

    try {
      const transport = this.getTransporter();
      const info = await transport.sendMail({
        from: `"${fromName.replace(/["\r\n]/g, '')}" <${fromAddress}>`,
        to: message.to,
        subject: message.subject,
        text: message.text,
        html: message.html,
      });

      const accepted = Array.isArray(info.accepted) && info.accepted.length > 0;
      return {
        status: accepted ? 'ACCEPTED' : 'FAILED',
        provider: 'smtp',
        messageId: typeof info.messageId === 'string' ? info.messageId : undefined,
        ...(!accepted ? { error: 'SMTP server did not accept the recipient address' } : {}),
      };
    } catch (error) {
      const raw = error instanceof Error ? error.message : 'SMTP delivery failed';
      // Strip potential credentials/tokens from provider error strings before logging
      const sanitized = raw
        .replace(/([A-Za-z0-9_-]{24,})/g, '[REDACTED]')
        .replace(/[\r\n]+/g, ' ')
        .slice(0, 240);
      this.logger.error(`SMTP send failed for template=${message.template}: ${sanitized}`);
      return {
        status: 'FAILED',
        provider: 'smtp',
        error: sanitized,
      };
    }
  }

  private getTransporter(): Transporter {
    if (this.transporter) return this.transporter;

    const host = this.configService.get<string>('SMTP_HOST')!.trim();
    const port = Number(this.configService.get<string>('SMTP_PORT') ?? 587);
    const secureEnv = this.configService.get<string>('SMTP_SECURE');
    const secure = secureEnv === 'true' || port === 465;
    const user = this.configService.get<string>('SMTP_USER')?.trim();
    const pass = this.configService.get<string>('SMTP_PASS');

    this.transporter = nodemailer.createTransport({
      host,
      port: Number.isFinite(port) && port > 0 ? port : 587,
      secure,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
      ...(user && pass ? { auth: { user, pass } } : {}),
    });

    return this.transporter;
  }
}

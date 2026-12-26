import { Injectable, Logger } from '@nestjs/common';
import type { EmailMessage, EmailProvider, EmailSendResult } from './email.types';

/**
 * Safe development/test email adapter.
 * Logs redacted metadata only (never logs passwords, tokens, URLs containing tokens, or HTML bodies).
 */
@Injectable()
export class MockEmailProvider implements EmailProvider {
  readonly name = 'mock' as const;
  private readonly logger = new Logger(MockEmailProvider.name);

  isConfigured(): boolean {
    return true;
  }

  async send(message: EmailMessage): Promise<EmailSendResult> {
    const domain = message.to.split('@')[1] ?? 'unknown';
    this.logger.log(
      `[MOCK EMAIL] template=${message.template} recipientDomain=${domain} subject="${message.subject}" (SMTP not configured; email not actually transmitted)`,
    );
    return {
      status: 'MOCK_DEV',
      provider: 'mock',
      messageId: `mock-${Date.now()}`,
    };
  }
}

export type EmailDeliveryStatus =
  | 'ACCEPTED'
  | 'SENT'
  | 'DELIVERED'
  | 'BOUNCED'
  | 'FAILED'
  | 'MOCK_DEV'
  | 'SKIPPED_DUPLICATE';

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
  template: string;
  idempotencyKey?: string;
}

export interface EmailSendResult {
  status: EmailDeliveryStatus;
  provider: 'smtp' | 'mock';
  messageId?: string;
  error?: string;
}

export interface EmailProvider {
  readonly name: 'smtp' | 'mock';
  isConfigured(): boolean;
  send(message: EmailMessage): Promise<EmailSendResult>;
}

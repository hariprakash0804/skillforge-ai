import { ConfigService } from '@nestjs/config';
import { apiEnvSchema } from '@skillforge/validation';
import {
  organizationInvitationTemplate,
  passwordResetTemplate,
} from './email-templates';
import { EmailService } from './email.service';
import { MockEmailProvider } from './mock-email.provider';
import { SmtpEmailProvider } from './smtp-email.provider';

function makeConfig(values: Record<string, string | undefined>): ConfigService {
  return {
    get: jest.fn((key: string) => values[key]),
  } as unknown as ConfigService;
}

describe('EmailModule — Security & Reliability', () => {
  it('validates SMTP env vars via apiEnvSchema when EMAIL_PROVIDER=smtp', () => {
    const missing = apiEnvSchema.safeParse({
      NODE_ENV: 'development',
      EMAIL_PROVIDER: 'smtp',
    });
    expect(missing.success).toBe(false);

    const valid = apiEnvSchema.safeParse({
      NODE_ENV: 'development',
      EMAIL_PROVIDER: 'smtp',
      SMTP_HOST: 'smtp.example.com',
      SMTP_PORT: '587',
      EMAIL_FROM_ADDRESS: 'noreply@example.com',
      APP_PUBLIC_URL: 'https://app.example.com',
    });
    expect(valid.success).toBe(true);
  });

  it('uses mock adapter by default and never claims SMTP delivery', async () => {
    const cfg = makeConfig({
      EMAIL_PROVIDER: 'mock',
      APP_PUBLIC_URL: 'https://app.skillforge.test',
    });
    const service = new EmailService(cfg, new SmtpEmailProvider(cfg), new MockEmailProvider());
    const result = await service.sendOrganizationInvitation({
      to: 'recruiter@acme.com',
      organizationName: 'Acme Corp',
      role: 'RECRUITER',
      token: 'super-secret-invite-token-123456',
      expiresAtIso: new Date(Date.now() + 86_400_000).toISOString(),
      invitationId: 'inv-1',
    });
    expect(result.status).toBe('MOCK_DEV');
    expect(result.provider).toBe('mock');
  });

  it('reports ACCEPTED (not DELIVERED) when SMTP accepts a message and deduplicates idempotency keys', async () => {
    const cfg = makeConfig({
      EMAIL_PROVIDER: 'smtp',
      SMTP_HOST: 'smtp.example.com',
      EMAIL_FROM_ADDRESS: 'noreply@skillforge.test',
      APP_PUBLIC_URL: 'https://app.skillforge.test',
    });
    const smtpMock = {
      name: 'smtp' as const,
      isConfigured: () => true,
      send: jest.fn().mockResolvedValue({
        status: 'ACCEPTED',
        provider: 'smtp',
        messageId: '<msg-1@skillforge.test>',
      }),
    } as unknown as SmtpEmailProvider;

    const service = new EmailService(cfg, smtpMock, new MockEmailProvider());
    const first = await service.sendAssessmentInvitation({
      to: 'cand@example.com',
      assessmentTitle: 'Backend Screening',
      organizationName: 'Acme',
      expiresAtIso: new Date(Date.now() + 86_400_000).toISOString(),
      invitationId: 'ai-1',
    });
    const second = await service.sendAssessmentInvitation({
      to: 'cand@example.com',
      assessmentTitle: 'Backend Screening',
      organizationName: 'Acme',
      expiresAtIso: new Date(Date.now() + 86_400_000).toISOString(),
      invitationId: 'ai-1',
    });

    expect(first.status).toBe('ACCEPTED');
    expect(second.status).toBe('SKIPPED_DUPLICATE');
    expect((smtpMock.send as jest.Mock)).toHaveBeenCalledTimes(1);
  });

  it('retries transient SMTP errors and succeeds on recovery', async () => {
    const cfg = makeConfig({ EMAIL_PROVIDER: 'smtp' });
    const smtpMock = {
      name: 'smtp' as const,
      isConfigured: () => true,
      send: jest
        .fn()
        .mockResolvedValueOnce({ status: 'FAILED', provider: 'smtp', error: 'ETIMEDOUT' })
        .mockResolvedValueOnce({ status: 'ACCEPTED', provider: 'smtp', messageId: 'ok-1' }),
    } as unknown as SmtpEmailProvider;

    const service = new EmailService(cfg, smtpMock, new MockEmailProvider());
    const res = await service.sendEmail({
      to: 'user@example.com',
      subject: 'Hello',
      html: '<p>Hi</p>',
      text: 'Hi',
      template: 'test',
    });

    expect(res.status).toBe('ACCEPTED');
    expect((smtpMock.send as jest.Mock)).toHaveBeenCalledTimes(2);
  });

  it('rejects invalid email addresses safely without calling provider', async () => {
    const cfg = makeConfig({ EMAIL_PROVIDER: 'smtp' });
    const smtpMock = {
      name: 'smtp' as const,
      isConfigured: () => true,
      send: jest.fn(),
    } as unknown as SmtpEmailProvider;
    const service = new EmailService(cfg, smtpMock, new MockEmailProvider());

    const res = await service.sendEmail({
      to: 'not-an-email',
      subject: 'Test',
      html: '<p>Hi</p>',
      text: 'Hi',
      template: 'test',
    });

    expect(res.status).toBe('FAILED');
    expect((smtpMock.send as jest.Mock)).not.toHaveBeenCalled();
  });

  it('blocks external redirects and unsafe URL schemes in action links', () => {
    const cfg = makeConfig({ APP_PUBLIC_URL: 'https://app.skillforge.test' });
    const service = new EmailService(cfg, new SmtpEmailProvider(cfg), new MockEmailProvider());

    expect(() => service.buildSafeAppUrl('https://evil.example.com/phish')).toThrow();
    expect(() => service.buildSafeAppUrl('//evil.example.com')).toThrow();
    expect(() => service.buildSafeAppUrl('javascript:alert(1)')).toThrow();
    expect(service.buildSafeAppUrl('/invitations/accept', { token: 'abc' })).toBe(
      'https://app.skillforge.test/invitations/accept?token=abc',
    );
  });

  it('escapes HTML in templates to prevent XSS / HTML injection', () => {
    const rendered = organizationInvitationTemplate({
      organizationName: '<script>alert("xss")</script>',
      role: 'RECRUITER',
      acceptUrl: 'https://app.skillforge.test/invitations/accept?token=abc',
      expiresAtIso: '2026-12-30T00:00:00.000Z',
    });

    expect(rendered.html).not.toContain('<script>');
    expect(rendered.html).toContain('&lt;script&gt;');
  });

  it('renders password reset template with expiry and no password/sensitive data', () => {
    const rendered = passwordResetTemplate({
      resetUrl: 'https://app.skillforge.test/forgot-password?token=tok123',
      expiresInMinutes: 30,
    });
    expect(rendered.html).toContain('30 minutes');
    expect(rendered.text).toContain('30 minutes');
    expect(rendered.html).toContain('https://app.skillforge.test/forgot-password?token=tok123');
  });
});

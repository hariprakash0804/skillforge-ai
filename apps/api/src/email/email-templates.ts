export interface RenderedEmailTemplate {
  subject: string;
  html: string;
  text: string;
  template: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wrapLayout(title: string, bodyHtml: string, footerNote?: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#080B14;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#F8FAFC;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#080B14;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:#111827;border:1px solid rgba(148,163,184,0.18);border-radius:16px;overflow:hidden;">
          <tr>
            <td style="padding:24px 28px;border-bottom:1px solid rgba(148,163,184,0.14);background:linear-gradient(135deg,#0D1220 0%,#182235 100%);">
              <span style="display:inline-block;font-size:16px;font-weight:700;letter-spacing:-0.01em;color:#F8FAFC;">SkillForge <span style="color:#A78BFA;">AI</span></span>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;font-size:14px;line-height:1.65;color:#CBD5E1;">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:18px 28px;border-top:1px solid rgba(148,163,184,0.14);background-color:#0D1220;font-size:12px;line-height:1.5;color:#64748B;">
              ${escapeHtml(footerNote ?? 'This is an automated transactional message from SkillForge AI. Please do not reply with sensitive credentials.')}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function actionButton(href: string, label: string): string {
  const safeHref = escapeHtml(href);
  return `<p style="margin:24px 0;"><a href="${safeHref}" style="display:inline-block;padding:12px 22px;border-radius:10px;background-color:#7C5CFF;color:#FFFFFF;font-size:14px;font-weight:600;text-decoration:none;">${escapeHtml(label)}</a></p>`;
}

export function organizationInvitationTemplate(params: {
  organizationName: string;
  role: string;
  acceptUrl: string;
  expiresAtIso: string;
}): RenderedEmailTemplate {
  const org = escapeHtml(params.organizationName);
  const role = escapeHtml(params.role.replace(/_/g, ' '));
  const expires = escapeHtml(new Date(params.expiresAtIso).toUTCString());
  const subject = `You're invited to join ${params.organizationName} on SkillForge AI`;

  return {
    template: 'organization_invitation',
    subject,
    html: wrapLayout(
      subject,
      `<h1 style="margin:0 0 12px;font-size:20px;color:#F8FAFC;">Join ${org}</h1>
       <p style="margin:0 0 12px;">You have been invited to join <strong>${org}</strong> with the role <strong>${role}</strong>.</p>
       ${actionButton(params.acceptUrl, 'Accept invitation')}
       <p style="margin:0 0 8px;font-size:12px;color:#94A3B8;">This invitation expires on ${expires} and can only be accepted by the invited email address.</p>
       <p style="margin:0;font-size:12px;color:#64748B;word-break:break-all;">Or open: ${escapeHtml(params.acceptUrl)}</p>`,
    ),
    text: [
      `You have been invited to join ${params.organizationName} on SkillForge AI as ${params.role.replace(/_/g, ' ')}.`,
      `Accept invitation: ${params.acceptUrl}`,
      `Expires: ${new Date(params.expiresAtIso).toUTCString()}`,
    ].join('\n\n'),
  };
}

export function assessmentInvitationTemplate(params: {
  assessmentTitle: string;
  organizationName: string;
  portalUrl: string;
  expiresAtIso: string;
}): RenderedEmailTemplate {
  const title = escapeHtml(params.assessmentTitle);
  const org = escapeHtml(params.organizationName);
  const expires = escapeHtml(new Date(params.expiresAtIso).toUTCString());
  const subject = `Assessment invitation: ${params.assessmentTitle}`;

  return {
    template: 'assessment_invitation',
    subject,
    html: wrapLayout(
      subject,
      `<h1 style="margin:0 0 12px;font-size:20px;color:#F8FAFC;">You have a new assessment</h1>
       <p style="margin:0 0 12px;"><strong>${org}</strong> has invited you to complete <strong>${title}</strong>.</p>
       ${actionButton(params.portalUrl, 'View invitation')}
       <p style="margin:0 0 8px;font-size:12px;color:#94A3B8;">Please respond before ${expires}. Make sure you sign in with this invited email address.</p>
       <p style="margin:0;font-size:12px;color:#64748B;word-break:break-all;">Portal link: ${escapeHtml(params.portalUrl)}</p>`,
    ),
    text: [
      `${params.organizationName} invited you to complete "${params.assessmentTitle}" on SkillForge AI.`,
      `View invitation: ${params.portalUrl}`,
      `Expires: ${new Date(params.expiresAtIso).toUTCString()}`,
    ].join('\n\n'),
  };
}

export function passwordResetTemplate(params: {
  resetUrl: string;
  expiresInMinutes: number;
}): RenderedEmailTemplate {
  const subject = 'Reset your SkillForge AI password';

  return {
    template: 'password_reset',
    subject,
    html: wrapLayout(
      subject,
      `<h1 style="margin:0 0 12px;font-size:20px;color:#F8FAFC;">Password reset request</h1>
       <p style="margin:0 0 12px;">We received a request to reset your SkillForge AI password. Use the single-use link below to choose a new password.</p>
       ${actionButton(params.resetUrl, 'Reset password')}
       <p style="margin:0 0 8px;font-size:12px;color:#94A3B8;">This link expires in ${params.expiresInMinutes} minutes. If you did not request this change, you can safely ignore this email.</p>`,
    ),
    text: [
      'We received a request to reset your SkillForge AI password.',
      `Reset link (expires in ${params.expiresInMinutes} minutes): ${params.resetUrl}`,
      'If you did not request this change, you can safely ignore this email.',
    ].join('\n\n'),
  };
}

export function emailVerificationTemplate(params: {
  verifyUrl: string;
  expiresInHours: number;
}): RenderedEmailTemplate {
  const subject = 'Verify your SkillForge AI email address';

  return {
    template: 'email_verification',
    subject,
    html: wrapLayout(
      subject,
      `<h1 style="margin:0 0 12px;font-size:20px;color:#F8FAFC;">Verify your email</h1>
       <p style="margin:0 0 12px;">Confirm your email address to complete your SkillForge AI account setup.</p>
       ${actionButton(params.verifyUrl, 'Verify email')}
       <p style="margin:0;font-size:12px;color:#94A3B8;">This verification link expires in ${params.expiresInHours} hours.</p>`,
    ),
    text: [
      'Verify your email address to complete your SkillForge AI account setup.',
      `Verification link (expires in ${params.expiresInHours} hours): ${params.verifyUrl}`,
    ].join('\n\n'),
  };
}

export function assessmentNotificationTemplate(params: {
  heading: string;
  message: string;
  actionUrl: string;
  actionLabel: string;
}): RenderedEmailTemplate {
  const subject = params.heading;

  return {
    template: 'assessment_notification',
    subject,
    html: wrapLayout(
      subject,
      `<h1 style="margin:0 0 12px;font-size:20px;color:#F8FAFC;">${escapeHtml(params.heading)}</h1>
       <p style="margin:0 0 12px;">${escapeHtml(params.message)}</p>
       ${actionButton(params.actionUrl, params.actionLabel)}`,
    ),
    text: [params.heading, params.message, `${params.actionLabel}: ${params.actionUrl}`].join('\n\n'),
  };
}

export function membershipNotificationTemplate(params: {
  organizationName: string;
  eventDescription: string;
  workspaceUrl: string;
}): RenderedEmailTemplate {
  const subject = `Membership update for ${params.organizationName}`;

  return {
    template: 'membership_notification',
    subject,
    html: wrapLayout(
      subject,
      `<h1 style="margin:0 0 12px;font-size:20px;color:#F8FAFC;">Organization update</h1>
       <p style="margin:0 0 12px;"><strong>${escapeHtml(params.organizationName)}</strong>: ${escapeHtml(params.eventDescription)}</p>
       ${actionButton(params.workspaceUrl, 'Open workspace')}`,
    ),
    text: [
      `Membership update for ${params.organizationName}`,
      params.eventDescription,
      `Workspace: ${params.workspaceUrl}`,
    ].join('\n\n'),
  };
}

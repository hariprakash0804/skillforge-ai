import { MarketingShell } from '@/components/marketing/marketing-shell';
import { Badge } from '@/components/ui/badge';

const SECTIONS = [
  {
    title: '1. Data We Process',
    body: 'SkillForge AI stores account credentials (name, email, Argon2id password hash, role, status), organization membership records, assessment definitions, candidate profile details, submitted answers, evaluation outputs, AI usage metadata, and security audit logs.',
  },
  {
    title: '2. Authentication & Session Security',
    body: 'Refresh tokens are stored strictly as SHA-256 hashes inside PostgreSQL and delivered to browsers via HTTP-only cookies with SameSite protection and Secure enforced in production. Passwords, JWTs, and refresh secrets are never logged or transmitted to AI providers.',
  },
  {
    title: '3. Multi-Tenant Isolation',
    body: 'Organization-owned assessments, questions, invitations, candidate attempts, and analytics are isolated at the backend authorization and query layer. Unrelated organizations cannot inspect another tenant’s records.',
  },
  {
    title: '4. AI Provider Minimization',
    body: 'When using cloud AI providers such as Google Gemini, only task-relevant structured inputs are sent. When configured with local Ollama or the deterministic Mock provider, prompts remain entirely inside your deployment environment.',
  },
  {
    title: '5. Exports & Retention',
    body: 'Authorized administrators may export evaluation and organization summaries as formula-safe CSV files. Organizations are archived via soft-deletion to preserve historical audit records.',
  },
  {
    title: '6. Deployment Responsibility',
    body: 'Operators deploying SkillForge AI in production should adapt this policy template to match their jurisdiction, retention schedule, SMTP provider, and optional external execution sandboxes.',
  },
];

export default function PrivacyPage() {
  return (
    <MarketingShell>
      <section className="border-b border-sf-border py-14 sm:py-16">
        <div className="mx-auto max-w-3xl px-5 sm:px-6">
          <Badge variant="default">Legal</Badge>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-sf-text sm:text-4xl">
            Privacy Policy
          </h1>
          <p className="mt-2 text-sm text-sf-muted">
            Last updated: December 2026 · Applies to SkillForge AI platform deployments
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-3xl space-y-6 px-5 py-12 sm:px-6">
        {SECTIONS.map((s) => (
          <div key={s.title} className="sf-card p-6">
            <h2 className="text-base font-semibold text-sf-text">{s.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-sf-muted">{s.body}</p>
          </div>
        ))}
      </section>
    </MarketingShell>
  );
}

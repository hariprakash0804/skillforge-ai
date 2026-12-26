import { MarketingShell } from '@/components/marketing/marketing-shell';
import { Badge } from '@/components/ui/badge';

const TERMS = [
  {
    title: '1. Accounts & Role Boundaries',
    body: 'Users must provide accurate registration details and protect their account credentials. Self-registration grants CANDIDATE access on candidate routes or ORGANIZATION_ADMIN only within a newly created workspace on organization registration routes. SUPER_ADMIN privileges cannot be self-assigned.',
  },
  {
    title: '2. Organization Workspaces',
    body: 'Organization administrators are responsible for managing memberships, invitations, and role assignments inside their tenant. Self-deletion of active accounts via member management and removing the last active administrator are prohibited by platform controls.',
  },
  {
    title: '3. Assessment Integrity',
    body: 'Candidates agree not to tamper with timers, attempt endpoints, or other users’ sessions. Published assessment snapshots remain immutable for active and completed attempts to maintain consistent scoring.',
  },
  {
    title: '4. AI-Assisted Content & Review',
    body: 'AI-generated questions, blueprints, performance analyses, and practice interviews are assistive drafts only. Organizations must review AI-generated content before publishing and must not treat automated AI scores as sole, autonomous hiring decisions.',
  },
  {
    title: '5. Acceptable Use & Code Safety',
    body: 'Submitting malicious code intended to compromise host infrastructure is prohibited. Untrusted candidate code is never executed directly inside the application API server.',
  },
  {
    title: '6. Disclaimer',
    body: 'When self-hosting SkillForge AI, operators are responsible for provisioning production SMTP, HTTPS certificates, database backups, isolated code execution (e.g., Judge0 CE), and applicable legal terms for their organization.',
  },
];

export default function TermsPage() {
  return (
    <MarketingShell>
      <section className="border-b border-sf-border py-14 sm:py-16">
        <div className="mx-auto max-w-3xl px-5 sm:px-6">
          <Badge variant="default">Legal</Badge>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-sf-text sm:text-4xl">
            Terms of Service
          </h1>
          <p className="mt-2 text-sm text-sf-muted">
            Last updated: December 2026 · Platform usage terms for organizations and candidates
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-3xl space-y-6 px-5 py-12 sm:px-6">
        {TERMS.map((t) => (
          <div key={t.title} className="sf-card p-6">
            <h2 className="text-base font-semibold text-sf-text">{t.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-sf-muted">{t.body}</p>
          </div>
        ))}
      </section>
    </MarketingShell>
  );
}

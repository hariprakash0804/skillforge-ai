import { AlertTriangle, CheckCircle2, KeyRound, Lock, ShieldCheck, Users } from 'lucide-react';
import Link from 'next/link';
import { MarketingShell } from '@/components/marketing/marketing-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

const CONTROLS = [
  {
    icon: KeyRound,
    title: 'Authentication & Sessions',
    items: [
      'Argon2id password hashing via @node-rs/argon2',
      'Short-lived JWT access tokens + rotating HTTP-only refresh cookies',
      'Atomic refresh rotation with token-reuse detection & session revocation',
      'CSRF Origin/Referer checks on cookie-authenticated endpoints',
      'Timing-safe dummy verification to prevent account enumeration',
    ],
  },
  {
    icon: Users,
    title: 'Multi-Tenant Authorization',
    items: [
      'Server-side OrgMembershipGuard validating membership & role per request',
      'Organization roles scoped strictly (SUPER_ADMIN cannot be self-assigned)',
      'Self-deletion blocked (403 Forbidden) on member removal endpoints',
      'Last active organization administrator protection',
      'Suspended users and archived organizations blocked immediately',
    ],
  },
  {
    icon: ShieldCheck,
    title: 'Assessment & Evaluation Integrity',
    items: [
      'Answer keys and hidden test cases excluded from candidate APIs',
      'Immutable published assessment snapshots tied to each attempt',
      'Server-authoritative exam timers & idempotent final submission',
      'Evaluation job lease claiming with stale-worker protection',
      'Zero arbitrary code execution inside the NestJS API process',
    ],
  },
  {
    icon: Lock,
    title: 'API, AI & Export Hardening',
    items: [
      'Strict DTO validation via class-validator and Zod output schemas',
      'Organization AI usage quotas & PII minimization before LLM calls',
      'Formula-injection protection and RFC-4180 escaping for CSV exports',
      'Rate limiting on auth endpoints via NestJS ThrottlerGuard',
      'Audit logs capturing critical org, membership, and evaluation events',
    ],
  },
];

export default function SecurityPage() {
  return (
    <MarketingShell>
      <section className="border-b border-sf-border py-16 sm:py-20">
        <div className="mx-auto max-w-4xl px-5 text-center sm:px-6">
          <Badge variant="success">Security &amp; Trust</Badge>
          <h1 className="mt-4 text-4xl font-bold tracking-tight text-sf-text sm:text-5xl">
            Transparent security architecture from database to browser.
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-sf-muted sm:text-lg">
            SkillForge AI documents both implemented safeguards and optional external integrations
            honestly—never claiming unconfigured controls are active.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl space-y-8 px-5 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-5 md:grid-cols-2">
          {CONTROLS.map((group) => {
            const Icon = group.icon;
            return (
              <div key={group.title} className="sf-card p-6 sm:p-7">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/25 bg-emerald-500/12 text-emerald-400">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="mt-4 text-lg font-bold text-sf-text">{group.title}</h2>
                <ul className="mt-4 space-y-2.5 text-sm text-sf-muted">
                  {group.items.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-6 sm:p-7">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
            <div>
              <h3 className="text-base font-semibold text-sf-text">
                External Integrations Not Enabled by Default
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-sf-muted">
                In local/development deployments, the following integrations require explicit
                provisioning before production launch:
              </p>
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-sf-muted">
                <li>Isolated Judge0 CE code-execution sandbox (coding evaluations report BLOCKED until configured)</li>
                <li>Production SMTP provider for password reset and invitation email delivery</li>
                <li>Dedicated object storage and malware scanning for candidate resume uploads</li>
              </ul>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link href="/status">
            <Button variant="secondary">View live system status</Button>
          </Link>
          <Link href="/docs">
            <Button>Read technical docs</Button>
          </Link>
        </div>
      </section>
    </MarketingShell>
  );
}

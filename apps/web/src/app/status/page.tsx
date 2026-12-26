import { Activity, Database, Server, ShieldCheck } from 'lucide-react';
import { MarketingShell } from '@/components/marketing/marketing-shell';
import { SystemStatusCard } from '@/components/shared/system-status-card';
import { Badge } from '@/components/ui/badge';

const COMPONENTS = [
  {
    icon: Server,
    name: 'REST API (/api/v1)',
    detail: 'NestJS 10 service handling auth, multi-tenancy, assessments, evaluations, and analytics.',
  },
  {
    icon: Database,
    name: 'PostgreSQL Database',
    detail: 'Primary relational store managed with Prisma 5 versioned migrations.',
  },
  {
    icon: Activity,
    name: 'Evaluation Queue',
    detail: 'Database-backed idempotent lease coordination (optional Redis/BullMQ for scale).',
  },
  {
    icon: ShieldCheck,
    name: 'Auth & Security Guards',
    detail: 'Argon2id, rotating HTTP-only refresh cookies, CSRF Origin checks, and RBAC guards.',
  },
];

export default function StatusPage() {
  return (
    <MarketingShell>
      <section className="border-b border-sf-border py-16 sm:py-20">
        <div className="mx-auto max-w-4xl px-5 text-center sm:px-6">
          <Badge variant="success">Live Telemetry</Badge>
          <h1 className="mt-4 text-4xl font-bold tracking-tight text-sf-text sm:text-5xl">
            System Status
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-sf-muted sm:text-lg">
            Real-time health probe against the connected SkillForge AI backend endpoint.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-4xl space-y-8 px-5 py-16 sm:px-6">
        <SystemStatusCard />

        <div className="grid gap-4 sm:grid-cols-2">
          {COMPONENTS.map((comp) => {
            const Icon = comp.icon;
            return (
              <div key={comp.name} className="sf-card p-5">
                <div className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4 text-[#A78BFA]" />
                  <h2 className="text-sm font-semibold text-sf-text">{comp.name}</h2>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-sf-muted">{comp.detail}</p>
              </div>
            );
          })}
        </div>
      </section>
    </MarketingShell>
  );
}

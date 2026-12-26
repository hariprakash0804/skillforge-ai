import { BookOpen, Cpu, Database, Server, Shield, Terminal } from 'lucide-react';
import Link from 'next/link';
import { MarketingShell } from '@/components/marketing/marketing-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

const API_GROUPS = [
  {
    prefix: '/api/v1/auth/*',
    desc: 'Register, login, organization register/login, refresh rotation, logout, logout-all, me.',
  },
  {
    prefix: '/api/v1/organizations/*',
    desc: 'Organization CRUD, member management, self-delete protection, invitations, audit logs.',
  },
  {
    prefix: '/api/v1/organizations/:id/assessments/*',
    desc: 'Assessment builder CRUD, lifecycle publish/archive/duplicate, and immutable snapshots.',
  },
  {
    prefix: '/api/v1/organizations/:id/questions/*',
    desc: 'Reusable question bank CRUD, bulk creation, categories, and tags filtering.',
  },
  {
    prefix: '/api/v1/candidate/* & /api/v1/candidates/me/*',
    desc: 'Candidate profiles, invitations, exam start, autosave, flagging, and idempotent submit.',
  },
  {
    prefix: '/api/v1/evaluations/* & /api/v1/organizations/:id/evaluations/*',
    desc: 'Automated objective grading, AI-assisted review, Judge0 adapter, manual overrides.',
  },
  {
    prefix: '/api/v1/organizations/:id/ai/* & /api/v1/interviews/*',
    desc: 'Question/assessment generation, performance analysis, usage quotas, practice interviews.',
  },
  {
    prefix: '/api/v1/organizations/:id/analytics/* & /api/v1/admin/*',
    desc: 'PostgreSQL analytics aggregations, CSV exports, Super Admin governance & queue health.',
  },
];

export default function DocsPage() {
  return (
    <MarketingShell>
      <section className="border-b border-sf-border py-16 sm:py-20">
        <div className="mx-auto max-w-4xl px-5 text-center sm:px-6">
          <Badge variant="cyan">Documentation</Badge>
          <h1 className="mt-4 text-4xl font-bold tracking-tight text-sf-text sm:text-5xl">
            Architecture, API reference &amp; quickstart.
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-sf-muted sm:text-lg">
            Everything developers and operators need to run, configure, and integrate with
            SkillForge AI.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl space-y-10 px-5 py-16 sm:px-6 lg:px-8">
        {/* Monorepo Stack */}
        <div className="grid gap-5 md:grid-cols-3">
          {[
            {
              icon: Terminal,
              title: 'Frontend (apps/web)',
              desc: 'Next.js 15 App Router, React 18, TypeScript, Tailwind CSS, TanStack Query, React Hook Form, Zod, Recharts, Framer Motion.',
            },
            {
              icon: Server,
              title: 'Backend (apps/api)',
              desc: 'NestJS 10 REST API under /api/v1, Argon2id, JWT + HTTP-only cookies, Swagger/OpenAPI, throttler guards, structured audit logs.',
            },
            {
              icon: Database,
              title: 'Data & AI',
              desc: 'PostgreSQL + Prisma 5 ORM with versioned migrations, shared-types & validation workspaces, Gemini / Ollama / Mock AI adapters.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="sf-card p-6">
                <Icon className="h-5 w-5 text-[#A78BFA]" />
                <h2 className="mt-3 text-base font-semibold text-sf-text">{item.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-sf-muted">{item.desc}</p>
              </div>
            );
          })}
        </div>

        {/* Local Quickstart */}
        <div className="sf-card p-7">
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-5 w-5 text-[#38BDF8]" />
            <h2 className="text-xl font-bold text-sf-text">Local Quickstart</h2>
          </div>
          <div className="mt-4 overflow-x-auto rounded-xl border border-sf-border bg-[#05070E] p-5 font-mono text-xs leading-relaxed text-slate-200">
            <p className="text-slate-500"># 1. Install dependencies &amp; build shared packages</p>
            <p>npm install</p>
            <p>npm run build --workspace=@skillforge/shared-types</p>
            <p className="mt-3 text-slate-500"># 2. Validate schema &amp; apply Prisma migrations</p>
            <p>npm run prisma:validate</p>
            <p>npm run prisma:migrate --workspace=@skillforge/api</p>
            <p className="mt-3 text-slate-500"># 3. Start backend API (:4000) and frontend (:3000)</p>
            <p>npm run dev:api</p>
            <p>npm run dev:web</p>
          </div>
          <p className="mt-3 text-xs text-sf-muted">
            When running the backend locally, interactive Swagger/OpenAPI documentation is served at{' '}
            <code className="rounded bg-sf-elevated px-1.5 py-0.5 text-sf-text">
              http://localhost:4000/api/docs
            </code>
            .
          </p>
        </div>

        {/* API Groups */}
        <div className="sf-card p-7">
          <div className="flex items-center gap-2.5">
            <Cpu className="h-5 w-5 text-[#A78BFA]" />
            <h2 className="text-xl font-bold text-sf-text">REST API Reference Groups</h2>
          </div>
          <div className="mt-5 grid gap-3 md:grid-cols-2">
            {API_GROUPS.map((group) => (
              <div
                key={group.prefix}
                className="rounded-xl border border-sf-border bg-sf-bg/60 p-4"
              >
                <p className="font-mono text-xs font-semibold text-[#A78BFA]">{group.prefix}</p>
                <p className="mt-1.5 text-xs leading-relaxed text-sf-muted">{group.desc}</p>
              </div>
            ))}
          </div>
        </div>

        {/* AI Providers */}
        <div className="sf-card flex flex-col justify-between gap-4 p-7 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <Shield className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
            <div>
              <h3 className="text-base font-semibold text-sf-text">
                Full documentation files live in the repository
              </h3>
              <p className="mt-1 text-sm text-sf-muted">
                Inspect <code className="rounded bg-sf-elevated px-1.5 py-0.5">docs/</code> for
                security audit, threat model, Docker setup, CI/CD, and backup recovery guides.
              </p>
            </div>
          </div>
          <Link href="/status">
            <Button variant="secondary" size="sm">
              Check API Status
            </Button>
          </Link>
        </div>
      </section>
    </MarketingShell>
  );
}

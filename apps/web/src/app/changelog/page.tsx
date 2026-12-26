import { MarketingShell } from '@/components/marketing/marketing-shell';
import { Badge } from '@/components/ui/badge';

const RELEASES = [
  {
    tag: 'UI Transformation',
    date: 'December 2026',
    title: 'Premium Dark/Light Design System, Collapsible Shells & Marketing Site',
    items: [
      'Introduced CSS token system with dark-first (#080B14) and persistent light themes.',
      'Unified collapsible AppShell sidebar with Framer Motion transitions and mobile drawer.',
      'Upgraded split-screen authentication pages, Super Admin portal, AI Studio, and distraction-free Exam UI.',
      'Expanded public site with interactive product preview, FAQ, 5-column footer, and 11 resource/legal routes.',
    ],
  },
  {
    tag: 'Org Auth & Safety',
    date: 'December 2026',
    title: 'Dedicated Organization Auth & Self-Deletion Protection',
    items: [
      'Added /organization/login and /organization/register backed by transactional API endpoints.',
      'Blocked candidate-only accounts from organization-member login (403 Forbidden).',
      'Enforced HTTP 403 self-deletion protection in member management backend and UI.',
    ],
  },
  {
    tag: 'Phase 10–11',
    date: 'December 2026',
    title: 'Node 24 LTS Docker Baseline, GHCR CI/CD & Testing Suites',
    items: [
      'Upgraded Next.js and Zod dependencies; enforced immediate token revocation on suspension.',
      'Published multi-stage API and Web Docker images to GHCR via GitHub Actions.',
      'Added Vitest + React Testing Library frontend tests and live PostgreSQL integration tests.',
    ],
  },
  {
    tag: 'Phases 6–8',
    date: 'December 2026',
    title: 'Evaluation Engine, Live AI Providers & Analytics Dashboards',
    items: [
      'Built deterministic objective grading, isolated Judge0 adapter, and lease-based evaluation jobs.',
      'Connected Gemini, Ollama, and Mock providers to question generation, assessment blueprints, and performance analysis.',
      'Shipped Organization, Candidate, and Super Admin analytics with formula-safe CSV exports.',
    ],
  },
  {
    tag: 'Phases 1–5',
    date: 'December 2026',
    title: 'Foundation, Auth, Multi-Tenancy, Assessments & Candidate Portal',
    items: [
      'Monorepo setup with Next.js 15, NestJS 10, Prisma 5, and PostgreSQL.',
      'Argon2id auth, rotating HTTP-only refresh cookies, RBAC, and organization membership isolation.',
      'Reusable question bank, assessment builder, immutable published snapshots, and autosaved exam UI.',
    ],
  },
];

export default function ChangelogPage() {
  return (
    <MarketingShell>
      <section className="border-b border-sf-border py-16 sm:py-20">
        <div className="mx-auto max-w-4xl px-5 text-center sm:px-6">
          <Badge variant="accent">Changelog</Badge>
          <h1 className="mt-4 text-4xl font-bold tracking-tight text-sf-text sm:text-5xl">
            Platform releases &amp; engineering milestones.
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-sf-muted sm:text-lg">
            A factual record of features, security hardening, and design upgrades delivered in
            SkillForge AI.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-4xl space-y-6 px-5 py-16 sm:px-6 lg:px-8">
        {RELEASES.map((release) => (
          <article key={release.title} className="sf-card p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge variant="cyan">{release.tag}</Badge>
              <span className="font-mono text-xs text-sf-subtle">{release.date}</span>
            </div>
            <h2 className="mt-3 text-xl font-bold text-sf-text">{release.title}</h2>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-relaxed text-sf-muted">
              {release.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </article>
        ))}
      </section>
    </MarketingShell>
  );
}

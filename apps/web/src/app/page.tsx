import { Code2, ShieldCheck, Sparkles } from 'lucide-react';
import { AuthHeaderActions } from '@/components/shared/auth-header-actions';
import { SystemStatusCard } from '@/components/shared/system-status-card';

const modules = [
  {
    icon: Code2,
    title: 'Multi-Format Assessments',
    description:
      'Support for MCQ, multiple-select, coding challenges, SQL tasks, and structured subjective answers.',
  },
  {
    icon: Sparkles,
    title: 'Provider-Independent AI',
    description:
      'Decoupled FastAPI service supporting local Ollama, Gemini API, and mock development adapters.',
  },
  {
    icon: ShieldCheck,
    title: 'Tenant & Role Isolation',
    description:
      'Organization-scoped PostgreSQL architecture for Super Admins, Recruiters, and Candidates.',
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-900 text-sm font-bold text-white">
              SF
            </div>
            <div>
              <p className="text-base font-semibold leading-tight text-navy-900">SkillForge AI</p>
              <p className="text-xs text-slate-500">Phase 2 Authentication</p>
            </div>
          </div>

          <AuthHeaderActions />
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-16">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold uppercase tracking-wide text-brand-600">
            Technical Assessment Platform
          </p>
          <h1 className="mt-3 text-4xl font-bold tracking-tight text-navy-900 sm:text-5xl">
            Structured hiring powered by automated evaluation and AI insights.
          </h1>
          <p className="mt-5 text-lg leading-relaxed text-slate-600">
            The monorepo foundation is initialized with Next.js, NestJS, Prisma, and PostgreSQL
            configuration. Authentication, organization management, assessments, and AI workflows
            will be enabled phase by phase.
          </p>
        </div>

        <div className="mt-10 max-w-2xl">
          <SystemStatusCard />
        </div>

        <section className="mt-14 grid gap-6 md:grid-cols-3">
          {modules.map((item) => {
            const Icon = item.icon;
            return (
              <article
                key={item.title}
                className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-navy-900/5 text-navy-900">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="mt-4 text-base font-semibold text-navy-900">{item.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.description}</p>
              </article>
            );
          })}
        </section>
      </main>
    </div>
  );
}

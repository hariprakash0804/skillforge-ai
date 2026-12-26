'use client';

import { motion } from 'framer-motion';
import {
  ArrowRight,
  BarChart3,
  Bot,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Code2,
  Cpu,
  Layers,
  Lock,
  ShieldCheck,
  Sparkles,
  Timer,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { AuthHeaderActions } from '@/components/shared/auth-header-actions';
import { SystemStatusCard } from '@/components/shared/system-status-card';
import { SkillForgeLogo } from '@/components/ui/logo';
import { SF_EASE } from '@/components/ui/motion';

const WORKFLOW_STEPS = [
  {
    step: '01',
    icon: Layers,
    title: 'Author & Structure',
    description:
      'Build reusable MCQ, multi-select, true/false, short-answer, and coding questions or draft blueprints with AI Studio.',
  },
  {
    step: '02',
    icon: ShieldCheck,
    title: 'Publish Immutable Snapshots',
    description:
      'Lock published assessment versions so every candidate attempt is evaluated against the exact configuration assigned.',
  },
  {
    step: '03',
    icon: Timer,
    title: 'Deliver Secure Exams',
    description:
      'Candidates experience a calm, distraction-free exam UI with server-authoritative timers and debounced autosave.',
  },
  {
    step: '04',
    icon: BarChart3,
    title: 'Evaluate & Decide with Evidence',
    description:
      'Combine deterministic grading, isolated coding evaluation adapters, and rubric-based AI review with full audit trails.',
  },
];

const FEATURES = [
  {
    icon: Code2,
    title: 'Multi-Format Technical Engine',
    description:
      'Single-choice, multi-select with partial credit, true/false, short-answer rubrics, and coding challenges with hidden test cases.',
    accent: 'text-[#A78BFA] bg-[#7C5CFF]/15 border-[#7C5CFF]/25',
  },
  {
    icon: Sparkles,
    title: 'Provider-Independent AI Studio',
    description:
      'Switch seamlessly between Gemini API, local Ollama models, or deterministic mock mode with strict Zod schema validation.',
    accent: 'text-[#38BDF8] bg-[#38BDF8]/15 border-[#38BDF8]/25',
  },
  {
    icon: Lock,
    title: 'Multi-Tenant RBAC & Security',
    description:
      'Argon2id password hashing, rotating HTTP-only refresh cookies, organization-scoped guards, and full administrative audit logs.',
    accent: 'text-emerald-400 bg-emerald-500/15 border-emerald-500/25',
  },
  {
    icon: Bot,
    title: 'AI Interview Practice',
    description:
      'Structured technical interview sessions with adaptive follow-up questions, topic coverage summaries, and candidate feedback.',
    accent: 'text-amber-400 bg-amber-500/15 border-amber-500/25',
  },
  {
    icon: ClipboardCheck,
    title: 'Durable Evaluation Pipelines',
    description:
      'Idempotent background job leases, stale-worker protection, retries, dead-letter tracking, and human reviewer overrides.',
    accent: 'text-[#A78BFA] bg-[#7C5CFF]/15 border-[#7C5CFF]/25',
  },
  {
    icon: BarChart3,
    title: 'Real-Time Analytics & Exports',
    description:
      'Role-scoped dashboards for Super Admins, Organizations, and Candidates powered by live PostgreSQL aggregations and safe CSV exports.',
    accent: 'text-[#38BDF8] bg-[#38BDF8]/15 border-[#38BDF8]/25',
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-sf-bg text-sf-text">
      {/* Sticky Glass Header */}
      <header className="sf-glass-strong sticky top-0 z-40 border-b border-sf-border">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-3.5 sm:px-6 lg:px-8">
          <SkillForgeLogo subtitle="Assessment Platform" />

          <nav className="hidden items-center gap-6 text-sm font-medium text-sf-muted md:flex">
            <a href="#features" className="transition hover:text-sf-text">
              Features
            </a>
            <a href="#workflow" className="transition hover:text-sf-text">
              Workflow
            </a>
            <a href="#platform" className="transition hover:text-sf-text">
              Portals
            </a>
            <a href="#status" className="transition hover:text-sf-text">
              Status
            </a>
          </nav>

          <AuthHeaderActions />
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-sf-border">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-32 left-1/2 h-[540px] w-[960px] -translate-x-1/2 rounded-full bg-[#7C5CFF]/20 blur-[140px] animate-sf-aurora"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-0 top-24 h-[360px] w-[420px] rounded-full bg-[#38BDF8]/12 blur-[120px] animate-sf-aurora"
            style={{ animationDelay: '-7s' }}
          />
          <div
            aria-hidden="true"
            className="sf-grid-bg pointer-events-none absolute inset-0 opacity-30 [mask-image:radial-gradient(ellipse_at_top,black_20%,transparent_72%)]"
          />

          <div className="relative mx-auto max-w-7xl px-5 pb-20 pt-16 sm:px-6 sm:pt-24 lg:px-8 lg:pb-24">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: SF_EASE }}
              className="mx-auto max-w-3xl text-center"
            >
              <span className="inline-flex items-center gap-2 rounded-full border border-[#7C5CFF]/35 bg-[#7C5CFF]/12 px-3.5 py-1 text-xs font-semibold text-[#C4B5FD]">
                <Sparkles className="h-3.5 w-3.5" />
                AI-Powered Technical Assessment &amp; Interview Platform
              </span>

              <h1 className="mt-6 text-4xl font-bold tracking-tight text-sf-text sm:text-5xl lg:text-[58px] lg:leading-[1.08]">
                Evaluate engineering talent with{' '}
                <span className="sf-text-gradient">precision, speed, and trust.</span>
              </h1>

              <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-sf-muted sm:text-lg">
                SkillForge AI unifies multi-format assessments, isolated evaluation pipelines,
                provider-independent AI assistance, and multi-tenant analytics in one modern
                workspace for hiring teams and candidates.
              </p>

              <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
                <Link
                  href="/organization/register"
                  className="sf-accent-btn inline-flex h-11 items-center gap-2 rounded-xl px-6 text-sm font-semibold"
                >
                  Register Organization
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/register"
                  className="inline-flex h-11 items-center gap-2 rounded-xl border border-sf-border-strong bg-sf-card px-6 text-sm font-semibold text-sf-text transition hover:bg-sf-elevated"
                >
                  Candidate Sign Up
                </Link>
                <Link
                  href="/organization/login"
                  className="inline-flex h-11 items-center gap-2 rounded-xl px-4 text-sm font-medium text-sf-muted transition hover:text-sf-text"
                >
                  Organization Login
                </Link>
              </div>
            </motion.div>

            {/* Architectural Product Preview Window */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.1, ease: SF_EASE }}
              className="mx-auto mt-14 max-w-5xl"
            >
              <div className="sf-glass overflow-hidden rounded-2xl border border-sf-border-strong shadow-sf-elevated">
                <div className="flex items-center justify-between border-b border-sf-border bg-sf-bg/70 px-4 py-3">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-red-500/70" />
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-500/70" />
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/70" />
                  </div>
                  <span className="font-mono text-[11px] text-sf-subtle">
                    skillforge-ai / workspace / assessment-engine
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/12 px-2 py-0.5 text-[10px] font-semibold text-emerald-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    RBAC Active
                  </span>
                </div>

                <div className="grid gap-4 p-5 sm:p-6 md:grid-cols-3">
                  <div className="rounded-xl border border-sf-border bg-sf-bg/60 p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wider text-sf-subtle">
                        Question Formats
                      </span>
                      <Code2 className="h-4 w-4 text-[#A78BFA]" />
                    </div>
                    <div className="mt-3 space-y-2">
                      {['MCQ Single & Multiple', 'True / False Logic', 'Short Answer Rubrics', 'Coding Test Cases'].map(
                        (item) => (
                          <div
                            key={item}
                            className="flex items-center gap-2 rounded-lg border border-sf-border bg-sf-card px-3 py-2 text-xs text-sf-text"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                            <span>{item}</span>
                          </div>
                        ),
                      )}
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#7C5CFF]/30 bg-gradient-to-b from-[#7C5CFF]/12 to-transparent p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wider text-[#C4B5FD]">
                        AI Studio Providers
                      </span>
                      <Cpu className="h-4 w-4 text-[#38BDF8]" />
                    </div>
                    <div className="mt-3 space-y-2.5">
                      {[
                        { label: 'Google Gemini API', tag: 'Cloud' },
                        { label: 'Ollama Local Models', tag: 'Self-Hosted' },
                        { label: 'Deterministic Mock', tag: 'Zero-Cost Dev' },
                      ].map((provider) => (
                        <div
                          key={provider.label}
                          className="flex items-center justify-between rounded-lg border border-sf-border bg-sf-card px-3 py-2.5"
                        >
                          <span className="text-xs font-medium text-sf-text">{provider.label}</span>
                          <span className="rounded-full bg-[#38BDF8]/15 px-2 py-0.5 text-[10px] font-semibold text-[#38BDF8]">
                            {provider.tag}
                          </span>
                        </div>
                      ))}
                    </div>
                    <p className="mt-3 text-[11px] leading-relaxed text-sf-muted">
                      Structured JSON outputs verified with Zod. Human review required before publishing.
                    </p>
                  </div>

                  <div className="rounded-xl border border-sf-border bg-sf-bg/60 p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wider text-sf-subtle">
                        Evaluation Pipeline
                      </span>
                      <ShieldCheck className="h-4 w-4 text-emerald-400" />
                    </div>
                    <div className="mt-3 space-y-2">
                      {[
                        'Immutable published snapshots',
                        'Server-authoritative exam timers',
                        'Idempotent job lease claiming',
                        'Cross-tenant isolation guards',
                      ].map((item) => (
                        <div
                          key={item}
                          className="flex items-center gap-2 rounded-lg border border-sf-border bg-sf-card px-3 py-2 text-xs text-sf-text"
                        >
                          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#7C5CFF]" />
                          <span>{item}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* Features Grid */}
        <section id="features" className="mx-auto max-w-7xl px-5 py-20 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#A78BFA]">
              Platform Capabilities
            </p>
            <h2 className="mt-2.5 text-3xl font-bold tracking-tight text-sf-text sm:text-4xl">
              Everything required to run trustworthy technical hiring.
            </h2>
            <p className="mt-3 text-base text-sf-muted">
              Engineered on Next.js 15, NestJS, Prisma, and PostgreSQL with strict TypeScript
              boundaries and multi-tenant isolation.
            </p>
          </div>

          <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <article key={feature.title} className="sf-card-interactive p-6">
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-xl border ${feature.accent}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-sf-text">{feature.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-sf-muted">
                    {feature.description}
                  </p>
                </article>
              );
            })}
          </div>
        </section>

        {/* Workflow Section */}
        <section id="workflow" className="border-y border-sf-border bg-sf-secondary/60">
          <div className="mx-auto max-w-7xl px-5 py-20 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#38BDF8]">
                Assessment Workflow
              </p>
              <h2 className="mt-2.5 text-3xl font-bold tracking-tight text-sf-text sm:text-4xl">
                From question bank to auditable evaluation in four steps.
              </h2>
            </div>

            <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
              {WORKFLOW_STEPS.map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.step} className="sf-card relative p-6">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-semibold text-[#A78BFA]">
                        {item.step}
                      </span>
                      <Icon className="h-4 w-4 text-sf-subtle" />
                    </div>
                    <h3 className="mt-4 text-base font-semibold text-sf-text">{item.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-sf-muted">
                      {item.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Organizations vs Candidates Portals */}
        <section id="platform" className="mx-auto max-w-7xl px-5 py-20 sm:px-6 lg:px-8">
          <div className="grid gap-6 lg:grid-cols-2">
            <div className="sf-card-interactive relative overflow-hidden p-8">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#7C5CFF]/30 bg-[#7C5CFF]/15 text-[#A78BFA]">
                <Building2 className="h-5 w-5" />
              </div>
              <h3 className="mt-5 text-2xl font-bold text-sf-text">For Organizations &amp; Recruiters</h3>
              <p className="mt-2.5 text-sm leading-relaxed text-sf-muted">
                Manage isolated workspaces, invite team members with granular roles, author
                assessments, monitor evaluation queues, and export authorized CSV analytics.
              </p>
              <ul className="mt-5 space-y-2.5 text-sm text-sf-text">
                {[
                  'Dedicated organization authentication & tenant switching',
                  'AI-assisted question & blueprint draft generation',
                  'Manual review overrides with immutable audit logging',
                ].map((point) => (
                  <li key={point} className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#A78BFA]" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  href="/organization/register"
                  className="sf-accent-btn inline-flex h-10 items-center gap-2 rounded-xl px-5 text-sm font-semibold"
                >
                  Create workspace
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/organization/login"
                  className="inline-flex h-10 items-center rounded-xl border border-sf-border-strong px-4 text-sm font-medium text-sf-text hover:bg-sf-elevated"
                >
                  Sign in
                </Link>
              </div>
            </div>

            <div className="sf-card-interactive relative overflow-hidden p-8">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#38BDF8]/30 bg-[#38BDF8]/15 text-[#38BDF8]">
                <Users className="h-5 w-5" />
              </div>
              <h3 className="mt-5 text-2xl font-bold text-sf-text">For Candidates</h3>
              <p className="mt-2.5 text-sm leading-relaxed text-sf-muted">
                Accept invitations, maintain your profile, complete assessments in a focused
                distraction-free exam interface, and practice with AI-assisted technical interviews.
              </p>
              <ul className="mt-5 space-y-2.5 text-sm text-sf-text">
                {[
                  'Calm examination UI with clear question navigation & autosave',
                  'Server-verified timers and transparent submission receipts',
                  'Personal analytics, results history, and interview feedback',
                ].map((point) => (
                  <li key={point} className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#38BDF8]" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  href="/register"
                  className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#38BDF8]/20 border border-[#38BDF8]/35 px-5 text-sm font-semibold text-[#38BDF8] transition hover:bg-[#38BDF8]/30"
                >
                  Join as candidate
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/login"
                  className="inline-flex h-10 items-center rounded-xl border border-sf-border-strong px-4 text-sm font-medium text-sf-text hover:bg-sf-elevated"
                >
                  Sign in
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Live System Status */}
        <section id="status" className="mx-auto max-w-4xl px-5 pb-20 sm:px-6 lg:px-8">
          <div className="mb-5 text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-sf-subtle">
              Live Environment Check
            </p>
            <h2 className="mt-1.5 text-xl font-bold text-sf-text">Backend Service Connectivity</h2>
          </div>
          <SystemStatusCard />
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-sf-border bg-sf-secondary/50">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-5 py-8 text-xs text-sf-subtle sm:flex-row sm:px-6 lg:px-8">
          <SkillForgeLogo href="/" />
          <div className="flex flex-wrap items-center justify-center gap-5">
            <Link href="/login" className="hover:text-sf-text">
              Candidate Login
            </Link>
            <Link href="/organization/login" className="hover:text-sf-text">
              Organization Login
            </Link>
            <Link href="/organization/register" className="hover:text-sf-text">
              Register Organization
            </Link>
            <Link href="/forgot-password" className="hover:text-sf-text">
              Password Recovery
            </Link>
          </div>
          <p>&copy; {new Date().getFullYear()} SkillForge AI</p>
        </div>
      </footer>
    </div>
  );
}

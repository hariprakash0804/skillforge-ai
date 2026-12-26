'use client';

import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  BarChart3,
  Bot,
  Building2,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Code2,
  Cpu,
  Database,
  FileCode2,
  Layers,
  Lock,
  Shield,
  ShieldCheck,
  Sparkles,
  Timer,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { MarketingShell } from '@/components/marketing/marketing-shell';
import { SystemStatusCard } from '@/components/shared/system-status-card';
import { Badge } from '@/components/ui/badge';
import { SF_EASE } from '@/components/ui/motion';

type PreviewTab = 'assessments' | 'ai' | 'exam' | 'analytics';

const PREVIEW_TABS: Array<{ id: PreviewTab; label: string; icon: typeof Code2 }> = [
  { id: 'assessments', label: 'Assessment Engine', icon: Layers },
  { id: 'ai', label: 'AI Studio', icon: Sparkles },
  { id: 'exam', label: 'Candidate Exam UI', icon: FileCode2 },
  { id: 'analytics', label: 'Analytics & RBAC', icon: BarChart3 },
];

const ARCHITECTURE_PILLARS = [
  { icon: Database, label: 'Multi-Tenant PostgreSQL' },
  { icon: Lock, label: 'Argon2id & Refresh Rotation' },
  { icon: Cpu, label: 'Gemini · Ollama · Mock AI' },
  { icon: ShieldCheck, label: 'Immutable Snapshots' },
  { icon: Timer, label: 'Server-Authoritative Timers' },
  { icon: Shield, label: 'Full Audit Logging' },
];

const FEATURES = [
  {
    icon: Code2,
    title: 'Multi-Format Assessment Engine',
    description:
      'Author single-choice MCQ, multi-select with partial credit, true/false, short-answer rubrics, and coding questions with hidden test cases.',
    accent: 'text-[#A78BFA] bg-[#7C5CFF]/15 border-[#7C5CFF]/25',
  },
  {
    icon: Sparkles,
    title: 'Provider-Independent AI Studio',
    description:
      'Generate draft questions, assessment blueprints, and evidence-backed analyses via Gemini, local Ollama, or deterministic mock mode.',
    accent: 'text-[#38BDF8] bg-[#38BDF8]/15 border-[#38BDF8]/25',
  },
  {
    icon: Lock,
    title: 'Enterprise-Grade Tenant Isolation',
    description:
      'Organization-scoped membership guards, role-based access control, HTTP-only rotating refresh cookies, and CSRF origin checks.',
    accent: 'text-emerald-400 bg-emerald-500/15 border-emerald-500/25',
  },
  {
    icon: Bot,
    title: 'AI Practice Interviews',
    description:
      'Structured technical practice sessions featuring adaptive follow-up questions, topic coverage tracking, and transparent feedback.',
    accent: 'text-amber-400 bg-amber-500/15 border-amber-500/25',
  },
  {
    icon: ClipboardCheck,
    title: 'Durable Evaluation Pipelines',
    description:
      'Idempotent job leasing with stale-worker protection, automatic retries, dead-letter tracking, and auditable reviewer score overrides.',
    accent: 'text-[#A78BFA] bg-[#7C5CFF]/15 border-[#7C5CFF]/25',
  },
  {
    icon: BarChart3,
    title: 'Live Analytics & Safe CSV Exports',
    description:
      'Role-scoped dashboards for Super Admins, Organizations, and Candidates powered by PostgreSQL aggregations with formula-safe CSV exports.',
    accent: 'text-[#38BDF8] bg-[#38BDF8]/15 border-[#38BDF8]/25',
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    icon: Layers,
    title: 'Author & Structure',
    description:
      'Organize reusable questions into sections with marks, negative marking, and difficulty tags—or draft with AI Studio.',
  },
  {
    step: '02',
    icon: ShieldCheck,
    title: 'Publish Immutable Snapshots',
    description:
      'Lock published assessment versions so every candidate attempt is scored against the exact questions assigned.',
  },
  {
    step: '03',
    icon: Timer,
    title: 'Deliver Distraction-Free Exams',
    description:
      'Candidates complete assessments with server-authoritative timers, question flagging, and debounced PostgreSQL autosave.',
  },
  {
    step: '04',
    icon: BarChart3,
    title: 'Evaluate & Review with Evidence',
    description:
      'Deterministic grading, isolated coding-execution adapters, rubric-based AI assistance, and manual review controls.',
  },
];

const FAQS = [
  {
    q: 'Do paid AI API keys have to be configured to run SkillForge AI?',
    a: 'No. SkillForge AI is provider-independent. It supports a deterministic Mock provider for zero-cost development and testing, Ollama for self-hosted local models, and Google Gemini API when configured.',
  },
  {
    q: 'Does AI make autonomous hiring decisions or auto-publish questions?',
    a: 'Never. All AI-generated questions and assessment blueprints are saved as drafts requiring human review before publication. AI-assisted evaluations and practice interviews include confidence metadata and reviewer override controls.',
  },
  {
    q: 'How is multi-tenant organization data isolated?',
    a: 'Every organization-scoped API endpoint verifies the authenticated JWT, confirms active organization membership, validates organization-specific roles (ORGANIZATION_ADMIN or RECRUITER), and scopes all Prisma queries by organization ID.',
  },
  {
    q: 'How does SkillForge AI handle candidate code execution securely?',
    a: 'Untrusted candidate code is never executed inside the NestJS API process. The platform provides an isolated Judge0 execution adapter that returns a clear BLOCKED evaluation status when an external sandbox is not configured.',
  },
  {
    q: 'Can users delete their own accounts or accidentally remove the last admin?',
    a: 'No. The backend enforces 403 Forbidden ("You cannot delete your own account.") on self-removal and blocks demoting, suspending, or removing an organization’s last active administrator.',
  },
  {
    q: 'How are authentication sessions and passwords protected?',
    a: 'Passwords are hashed with Argon2id. Short-lived JWT access tokens are paired with rotating HTTP-only refresh cookies stored as SHA-256 hashes, with reuse detection, CSRF origin validation, and immediate revocation on logout or suspension.',
  },
];

export default function HomePage() {
  const [activeTab, setActiveTab] = useState<PreviewTab>('assessments');
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <MarketingShell>
      {/* 1. Hero Section */}
      <section className="relative overflow-hidden border-b border-sf-border">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-36 left-1/2 h-[560px] w-[1000px] -translate-x-1/2 rounded-full bg-[#7C5CFF]/22 blur-[140px] animate-sf-aurora"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-0 top-24 h-[380px] w-[420px] rounded-full bg-[#38BDF8]/14 blur-[120px] animate-sf-aurora"
          style={{ animationDelay: '-6s' }}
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
            <Link
              href="/changelog"
              className="inline-flex items-center gap-2 rounded-full border border-[#7C5CFF]/35 bg-[#7C5CFF]/12 px-3.5 py-1 text-xs font-semibold text-[#C4B5FD] transition hover:border-[#7C5CFF]/60"
            >
              <Sparkles className="h-3.5 w-3.5" />
              New: Redesigned Workspace, Org Auth &amp; Dual Theme
              <ArrowRight className="h-3 w-3" />
            </Link>

            <h1 className="mt-6 text-4xl font-bold tracking-tight text-sf-text sm:text-5xl lg:text-[60px] lg:leading-[1.06]">
              Evaluate engineering talent with{' '}
              <span className="sf-text-gradient">precision, speed, and trust.</span>
            </h1>

            <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-sf-muted sm:text-lg">
              SkillForge AI unifies multi-format assessments, isolated evaluation pipelines,
              provider-independent AI authoring, and multi-tenant analytics in one modern platform
              for hiring teams and candidates.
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
                href="/features"
                className="inline-flex h-11 items-center gap-2 rounded-xl px-4 text-sm font-medium text-sf-muted transition hover:text-sf-text"
              >
                Explore features
              </Link>
            </div>
          </motion.div>

          {/* 2. Interactive Tabbed Product Preview */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, delay: 0.08, ease: SF_EASE }}
            className="mx-auto mt-14 max-w-5xl"
          >
            <div className="mb-3 flex flex-wrap items-center justify-center gap-2">
              {PREVIEW_TABS.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                      active
                        ? 'border-[#7C5CFF]/45 bg-[#7C5CFF]/15 text-sf-text shadow-sf-glow-sm'
                        : 'border-sf-border bg-sf-card/70 text-sf-muted hover:border-sf-border-strong hover:text-sf-text'
                    }`}
                  >
                    <Icon className={`h-3.5 w-3.5 ${active ? 'text-[#A78BFA]' : 'text-sf-subtle'}`} />
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="sf-glass overflow-hidden rounded-2xl border border-sf-border-strong shadow-sf-elevated">
              <div className="flex items-center justify-between border-b border-sf-border bg-sf-bg/70 px-4 py-3">
                <div className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-red-500/70" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500/70" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500/70" />
                </div>
                <span className="font-mono text-[11px] text-sf-subtle">
                  skillforge-ai / {activeTab}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/12 px-2 py-0.5 text-[10px] font-semibold text-emerald-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  RBAC Active
                </span>
              </div>

              <div className="min-h-[260px] p-5 sm:p-7">
                <AnimatePresence mode="wait">
                  {activeTab === 'assessments' && (
                    <motion.div
                      key="assessments"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.18 }}
                      className="grid gap-4 md:grid-cols-3"
                    >
                      <div className="rounded-xl border border-sf-border bg-sf-bg/60 p-4 md:col-span-2">
                        <div className="flex items-center justify-between">
                          <h3 className="text-sm font-semibold text-sf-text">
                            Question Bank &amp; Sections
                          </h3>
                          <Badge variant="accent">5 Formats</Badge>
                        </div>
                        <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                          {[
                            ['MCQ Single', 'Exact match scoring'],
                            ['MCQ Multiple', 'Configurable partial credit'],
                            ['True / False', 'Instant deterministic grading'],
                            ['Short Answer', 'Normalized text & AI rubric'],
                            ['Coding Challenge', 'Starter code & hidden tests'],
                            ['Assessment Lifecycle', 'DRAFT → PUBLISHED → ARCHIVED'],
                          ].map(([title, desc]) => (
                            <div
                              key={title}
                              className="rounded-lg border border-sf-border bg-sf-card p-3"
                            >
                              <p className="text-xs font-semibold text-sf-text">{title}</p>
                              <p className="mt-0.5 text-[11px] text-sf-muted">{desc}</p>
                            </div>
                          ))}
                        </div>
                      </div>
                      <div className="flex flex-col justify-between rounded-xl border border-[#7C5CFF]/30 bg-gradient-to-b from-[#7C5CFF]/12 to-transparent p-4">
                        <div>
                          <p className="text-xs font-semibold uppercase tracking-wider text-[#C4B5FD]">
                            Snapshot Guarantee
                          </p>
                          <p className="mt-2 text-sm font-semibold text-sf-text">
                            Immutable published versions
                          </p>
                          <p className="mt-1.5 text-xs leading-relaxed text-sf-muted">
                            Every candidate attempt references the exact snapshot published when
                            started—preventing drift or retroactive tampering.
                          </p>
                        </div>
                        <Link
                          href="/features#assessments"
                          className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-[#A78BFA] hover:underline"
                        >
                          Learn more <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </motion.div>
                  )}

                  {activeTab === 'ai' && (
                    <motion.div
                      key="ai"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.18 }}
                      className="grid gap-4 md:grid-cols-3"
                    >
                      {[
                        {
                          name: 'Google Gemini API',
                          tag: 'Cloud LLM',
                          desc: 'Fast structured JSON generation when GEMINI_API_KEY is configured server-side.',
                        },
                        {
                          name: 'Ollama Local Models',
                          tag: 'Self-Hosted',
                          desc: 'Run open-weight models locally with zero third-party data transfer or API cost.',
                        },
                        {
                          name: 'Deterministic Mock',
                          tag: 'Dev & Tests',
                          desc: 'Consistent, cost-free responses so core platform workflows work out of the box.',
                        },
                      ].map((provider) => (
                        <div
                          key={provider.name}
                          className="rounded-xl border border-sf-border bg-sf-bg/60 p-5"
                        >
                          <Badge variant="cyan">{provider.tag}</Badge>
                          <h3 className="mt-3 text-sm font-semibold text-sf-text">
                            {provider.name}
                          </h3>
                          <p className="mt-1.5 text-xs leading-relaxed text-sf-muted">
                            {provider.desc}
                          </p>
                        </div>
                      ))}
                      <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-400 md:col-span-3">
                        Every response is validated with Zod schemas, tracked for organization
                        quotas, and saved as drafts requiring human review before publication.
                      </div>
                    </motion.div>
                  )}

                  {activeTab === 'exam' && (
                    <motion.div
                      key="exam"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.18 }}
                      className="grid gap-4 md:grid-cols-3"
                    >
                      <div className="rounded-xl border border-sf-border bg-sf-bg/60 p-5 md:col-span-2">
                        <div className="flex items-center justify-between border-b border-sf-border pb-3">
                          <span className="text-xs font-semibold text-sf-text">
                            Q2 / 10 · Coding Challenge
                          </span>
                          <span className="rounded-lg border border-sf-border-strong bg-sf-card px-2.5 py-1 font-mono text-xs font-bold text-sf-text">
                            42:18
                          </span>
                        </div>
                        <div className="mt-3 rounded-lg bg-[#05070E] p-3.5 font-mono text-[11px] leading-relaxed text-slate-300">
                          <span className="text-[#A78BFA]">function</span>{' '}
                          <span className="text-[#38BDF8]">twoSum</span>(nums, target) {'{'}
                          <br />
                          &nbsp;&nbsp;<span className="text-slate-500">
                            // Saved automatically to PostgreSQL with version check
                          </span>
                          <br />
                          {'}'}
                        </div>
                        <div className="mt-3 flex items-center justify-between text-[11px] text-sf-muted">
                          <span className="inline-flex items-center gap-1 text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Autosaved
                          </span>
                          <span>Hidden test cases never sent to client</span>
                        </div>
                      </div>
                      <div className="rounded-xl border border-sf-border bg-sf-bg/60 p-5">
                        <p className="text-xs font-semibold uppercase tracking-wider text-sf-subtle">
                          Exam Safeguards
                        </p>
                        <ul className="mt-3 space-y-2.5 text-xs text-sf-text">
                          {[
                            'Zero distracting animations',
                            'Server-authoritative timers',
                            'Optimistic concurrency checks',
                            'Idempotent final submission',
                            'Question review flagging',
                          ].map((item) => (
                            <li key={item} className="flex items-center gap-2">
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#38BDF8]" />
                              {item}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </motion.div>
                  )}

                  {activeTab === 'analytics' && (
                    <motion.div
                      key="analytics"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.18 }}
                      className="grid gap-4 md:grid-cols-3"
                    >
                      {[
                        {
                          role: 'SUPER_ADMIN',
                          title: 'Platform Governance',
                          items: ['Manage users & orgs', 'Queue & lease monitoring', 'AI usage oversight'],
                        },
                        {
                          role: 'ORGANIZATION_ADMIN',
                          title: 'Tenant Operations',
                          items: ['Member roles & invites', 'Self-delete protection', 'CSV report exports'],
                        },
                        {
                          role: 'CANDIDATE',
                          title: 'Personal Progress',
                          items: ['Score trends over time', 'Permitted results only', 'Interview feedback'],
                        },
                      ].map((block) => (
                        <div
                          key={block.role}
                          className="rounded-xl border border-sf-border bg-sf-bg/60 p-5"
                        >
                          <Badge variant="accent">{block.role}</Badge>
                          <h3 className="mt-3 text-sm font-semibold text-sf-text">{block.title}</h3>
                          <ul className="mt-3 space-y-2 text-xs text-sf-muted">
                            {block.items.map((item) => (
                              <li key={item} className="flex items-center gap-2">
                                <span className="h-1.5 w-1.5 rounded-full bg-[#7C5CFF]" />
                                {item}
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 3. Architecture Trust Strip (Factual — No Fake Logos) */}
      <section className="border-b border-sf-border bg-sf-secondary/50">
        <div className="mx-auto max-w-7xl px-5 py-8 sm:px-6 lg:px-8">
          <p className="mb-5 text-center text-[11px] font-semibold uppercase tracking-widest text-sf-subtle">
            Built on verified production engineering foundations
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {ARCHITECTURE_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div
                  key={pillar.label}
                  className="flex items-center justify-center gap-2 rounded-xl border border-sf-border bg-sf-card/60 px-3 py-2.5 text-center text-xs font-medium text-sf-muted"
                >
                  <Icon className="h-3.5 w-3.5 shrink-0 text-[#A78BFA]" />
                  <span>{pillar.label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. Capabilities Grid */}
      <section id="features" className="mx-auto max-w-7xl px-5 py-20 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#A78BFA]">
              Platform Capabilities
            </p>
            <h2 className="mt-2.5 text-3xl font-bold tracking-tight text-sf-text sm:text-4xl">
              Everything required to run trustworthy technical hiring.
            </h2>
            <p className="mt-3 text-base text-sf-muted">
              A complete monorepo powered by Next.js 15, NestJS, Prisma, and PostgreSQL with strict
              TypeScript across every boundary.
            </p>
          </div>
          <Link
            href="/features"
            className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-[#A78BFA] hover:underline"
          >
            View all features <ArrowRight className="h-4 w-4" />
          </Link>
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

      {/* 5. Four-Step Workflow */}
      <section id="workflow" className="border-y border-sf-border bg-sf-secondary/50">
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
                <div key={item.step} className="sf-card p-6">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-[#A78BFA]">
                      {item.step}
                    </span>
                    <Icon className="h-4 w-4 text-sf-subtle" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-sf-text">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-sf-muted">{item.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. Solutions for Organizations & Candidates */}
      <section id="platform" className="mx-auto max-w-7xl px-5 py-20 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="sf-card-interactive p-8">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#7C5CFF]/30 bg-[#7C5CFF]/15 text-[#A78BFA]">
              <Building2 className="h-5 w-5" />
            </div>
            <h3 className="mt-5 text-2xl font-bold text-sf-text">
              For Organizations &amp; Recruiters
            </h3>
            <p className="mt-2.5 text-sm leading-relaxed text-sf-muted">
              Manage isolated workspaces, invite team members with role restrictions, author
              multi-format assessments, monitor evaluation queues, and export CSV analytics.
            </p>
            <ul className="mt-5 space-y-2.5 text-sm text-sf-text">
              {[
                'Dedicated /organization/login and /organization/register flows',
                'AI-assisted question & assessment blueprint drafting',
                'Manual reviewer overrides with immutable audit logging',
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
                href="/solutions#recruiters"
                className="inline-flex h-10 items-center rounded-xl border border-sf-border-strong px-4 text-sm font-medium text-sf-text hover:bg-sf-elevated"
              >
                Learn more
              </Link>
            </div>
          </div>

          <div className="sf-card-interactive p-8">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#38BDF8]/30 bg-[#38BDF8]/15 text-[#38BDF8]">
              <Users className="h-5 w-5" />
            </div>
            <h3 className="mt-5 text-2xl font-bold text-sf-text">For Candidates</h3>
            <p className="mt-2.5 text-sm leading-relaxed text-sf-muted">
              Accept invitations, maintain your profile, complete assessments in a focused
              distraction-free exam UI, and prepare with AI-assisted practice interviews.
            </p>
            <ul className="mt-5 space-y-2.5 text-sm text-sf-text">
              {[
                'Distraction-free exam interface with autosave and flagging',
                'Server-verified timers and transparent submission receipts',
                'Personal score trends, results history, and interview feedback',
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
                className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#38BDF8]/35 bg-[#38BDF8]/15 px-5 text-sm font-semibold text-[#38BDF8] transition hover:bg-[#38BDF8]/25"
              >
                Join as candidate
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/solutions#candidates"
                className="inline-flex h-10 items-center rounded-xl border border-sf-border-strong px-4 text-sm font-medium text-sf-text hover:bg-sf-elevated"
              >
                Learn more
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Security Highlight Band */}
      <section className="border-y border-sf-border bg-sf-secondary/50">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 px-5 py-16 sm:px-6 lg:flex-row lg:items-center lg:px-8">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-emerald-400">
              <ShieldCheck className="h-4 w-4" />
              Security &amp; Integrity First
            </div>
            <h2 className="mt-2.5 text-2xl font-bold tracking-tight text-sf-text sm:text-3xl">
              Designed for strict multi-tenant isolation and assessment integrity.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-sf-muted">
              Argon2id password hashing, rotating refresh tokens with reuse detection, CSRF origin
              checks, formula-safe CSV exports, immutable published snapshots, and transparent
              documentation of optional infrastructure integrations.
            </p>
          </div>
          <Link
            href="/security"
            className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl border border-sf-border-strong bg-sf-card px-5 text-sm font-semibold text-sf-text transition hover:bg-sf-elevated"
          >
            Read security architecture
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* 8. FAQ Accordion */}
      <section id="faq" className="mx-auto max-w-4xl px-5 py-20 sm:px-6 lg:px-8">
        <div className="text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#A78BFA]">FAQ</p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-sf-text">
            Frequently asked questions
          </h2>
        </div>

        <div className="mt-10 space-y-3">
          {FAQS.map((faq, idx) => {
            const open = openFaq === idx;
            return (
              <div key={faq.q} className="sf-card overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenFaq(open ? null : idx)}
                  aria-expanded={open}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-sf-text transition hover:bg-sf-elevated/40"
                >
                  <span>{faq.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-sf-subtle transition-transform duration-200 ${
                      open ? 'rotate-180 text-[#A78BFA]' : ''
                    }`}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {open && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.18 }}
                      className="overflow-hidden"
                    >
                      <p className="border-t border-sf-border px-5 py-4 text-sm leading-relaxed text-sf-muted">
                        {faq.a}
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </section>

      {/* 9. Live System Status */}
      <section id="status" className="mx-auto max-w-4xl px-5 pb-16 sm:px-6 lg:px-8">
        <div className="mb-5 text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-sf-subtle">
            Live Environment Check
          </p>
          <h2 className="mt-1.5 text-xl font-bold text-sf-text">Backend Service Connectivity</h2>
        </div>
        <SystemStatusCard />
      </section>

      {/* 10. Closing CTA Banner */}
      <section className="mx-auto max-w-7xl px-5 pb-20 sm:px-6 lg:px-8">
        <div className="sf-glass relative overflow-hidden rounded-3xl border border-[#7C5CFF]/30 px-6 py-14 text-center shadow-sf-elevated sm:px-12">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/2 h-64 w-[640px] -translate-x-1/2 rounded-full bg-[#7C5CFF]/25 blur-[100px]"
          />
          <div className="relative mx-auto max-w-2xl">
            <h2 className="text-3xl font-bold tracking-tight text-sf-text sm:text-4xl">
              Ready to modernize your technical hiring workflow?
            </h2>
            <p className="mt-4 text-base text-sf-muted">
              Spin up an isolated organization workspace or create a candidate account to explore
              SkillForge AI directly.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/organization/register"
                className="sf-accent-btn inline-flex h-11 items-center gap-2 rounded-xl px-6 text-sm font-semibold"
              >
                Register Organization
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/docs"
                className="inline-flex h-11 items-center rounded-xl border border-sf-border-strong bg-sf-card px-6 text-sm font-semibold text-sf-text transition hover:bg-sf-elevated"
              >
                Read Documentation
              </Link>
            </div>
          </div>
        </div>
      </section>
    </MarketingShell>
  );
}

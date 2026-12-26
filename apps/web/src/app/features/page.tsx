import {
  BarChart3,
  Bot,
  CheckCircle2,
  ClipboardCheck,
  Code2,
  Lock,
  Sparkles,
  Timer,
} from 'lucide-react';
import Link from 'next/link';
import { MarketingShell } from '@/components/marketing/marketing-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

const FEATURE_SECTIONS = [
  {
    id: 'assessments',
    icon: Code2,
    badge: 'Assessment Engine',
    title: 'Multi-format technical assessments built for reliability.',
    description:
      'Design structured assessments with reusable question banks, sections, marks overrides, negative marking, randomization, and immutable published snapshots.',
    bullets: [
      'Single-choice MCQ, multi-select (with partial credit), and True/False',
      'Short-answer questions with normalized matching and rubric evaluation',
      'Coding challenges with starter code, language selection, and hidden test cases',
      'Controlled lifecycle: DRAFT → PUBLISHED → ARCHIVED with duplication',
    ],
  },
  {
    id: 'ai-studio',
    icon: Sparkles,
    badge: 'AI Studio',
    title: 'Provider-independent AI authoring with strict human oversight.',
    description:
      'Use Google Gemini API, self-hosted Ollama models, or the deterministic Mock adapter. Every AI output is validated against Zod schemas and saved as a draft.',
    bullets: [
      'AI Question Generator covering all 5 question types',
      'AI Assessment Blueprint Generator for section planning',
      'Evidence-backed Performance Analyzer with model metadata',
      'Organization-level token tracking and daily quota enforcement',
    ],
  },
  {
    id: 'evaluation',
    icon: ClipboardCheck,
    badge: 'Evaluation Pipeline',
    title: 'Idempotent automated grading with manual review controls.',
    description:
      'Separate deterministic grading from AI-assisted rubrics and isolated coding evaluation adapters. Preserve full auditability for every score change.',
    bullets: [
      'Deterministic scoring for objective questions and exact/normalized short answers',
      'Isolated Judge0 adapter returning BLOCKED when unconfigured (no unsafe execution)',
      'Lease-based background job claiming with stale-worker protection',
      'Manual reviewer score overrides logged to the organization audit trail',
    ],
  },
  {
    id: 'exam',
    icon: Timer,
    badge: 'Candidate Delivery',
    title: 'A calm, distraction-free examination workspace.',
    description:
      'Built for candidate concentration without distracting background motion, keeping timers and answer persistence trustworthy under network hiccups.',
    bullets: [
      'Server-authoritative countdown timers enforced on every API call',
      'Debounced PostgreSQL autosave with optimistic concurrency versioning',
      'Question navigation grid with answered and review-flag indicators',
      'Idempotent final submission with confirmation safeguard',
    ],
  },
  {
    id: 'interviews',
    icon: Bot,
    badge: 'Practice Interviews',
    title: 'AI-assisted technical interview preparation.',
    description:
      'Candidates can practice topic-based technical interviews with follow-up questions, difficulty adaptation, and structured feedback summaries.',
    bullets: [
      'Explicitly separated from recruiter-led hiring decisions',
      'Multi-turn conversation persistence and completion summaries',
      'Skill coverage highlights and constructive improvement cues',
    ],
  },
  {
    id: 'analytics',
    icon: BarChart3,
    badge: 'Analytics & RBAC',
    title: 'Live PostgreSQL insights scoped by role and tenant.',
    description:
      'Dedicated dashboards for Super Admins, Organization Admins, Recruiters, and Candidates with formula-safe CSV exports.',
    bullets: [
      'Organization score distributions, completion rates, and pass/fail charts',
      'Candidate performance trends and personal assessment history',
      'Super Admin queue health, dead-letter tracking, and user/org controls',
      'Strict authorization checks on every CSV export endpoint',
    ],
  },
];

export default function FeaturesPage() {
  return (
    <MarketingShell>
      <section className="relative overflow-hidden border-b border-sf-border py-16 sm:py-20">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 h-72 w-[720px] -translate-x-1/2 rounded-full bg-[#7C5CFF]/18 blur-[120px]"
        />
        <div className="relative mx-auto max-w-5xl px-5 text-center sm:px-6">
          <Badge variant="accent">Platform Features</Badge>
          <h1 className="mt-4 text-4xl font-bold tracking-tight text-sf-text sm:text-5xl">
            Engineered end-to-end for technical assessment teams.
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-sf-muted sm:text-lg">
            Explore every module powering SkillForge AI—from immutable question authoring to
            auditable scoring and multi-tenant analytics.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl space-y-6 px-5 py-16 sm:px-6 lg:px-8">
        {FEATURE_SECTIONS.map((section) => {
          const Icon = section.icon;
          return (
            <article
              key={section.id}
              id={section.id}
              className="sf-card scroll-mt-24 grid gap-6 p-7 sm:p-9 lg:grid-cols-12"
            >
              <div className="lg:col-span-5">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#7C5CFF]/30 bg-[#7C5CFF]/15 text-[#A78BFA]">
                  <Icon className="h-5 w-5" />
                </div>
                <Badge variant="cyan" className="mt-4">
                  {section.badge}
                </Badge>
                <h2 className="mt-3 text-2xl font-bold tracking-tight text-sf-text">
                  {section.title}
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-sf-muted">
                  {section.description}
                </p>
              </div>
              <div className="flex items-center lg:col-span-7">
                <ul className="grid w-full gap-3 sm:grid-cols-2">
                  {section.bullets.map((bullet) => (
                    <li
                      key={bullet}
                      className="flex items-start gap-2.5 rounded-xl border border-sf-border bg-sf-bg/60 p-4 text-sm text-sf-text"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          );
        })}

        <div className="sf-glass flex flex-col items-center justify-between gap-4 rounded-2xl border border-[#7C5CFF]/30 p-8 text-center sm:flex-row sm:text-left">
          <div className="flex items-center gap-3">
            <Lock className="h-6 w-6 shrink-0 text-[#A78BFA]" />
            <div>
              <h3 className="text-base font-semibold text-sf-text">
                Interested in how SkillForge AI enforces security?
              </h3>
              <p className="text-sm text-sf-muted">
                Read the transparent security posture and tenant isolation breakdown.
              </p>
            </div>
          </div>
          <Link href="/security">
            <Button variant="secondary">Security architecture</Button>
          </Link>
        </div>
      </section>
    </MarketingShell>
  );
}

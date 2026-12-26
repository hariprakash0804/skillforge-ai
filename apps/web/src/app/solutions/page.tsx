import { ArrowRight, Building2, CheckCircle2, Cpu, Users } from 'lucide-react';
import Link from 'next/link';
import { MarketingShell } from '@/components/marketing/marketing-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

const SOLUTIONS = [
  {
    id: 'recruiters',
    icon: Building2,
    badge: 'For Hiring Teams & Recruiters',
    title: 'Standardize technical screening without slowing down pipelines.',
    description:
      'Create repeatable assessments, invite candidates individually, monitor attempt statuses, review automated scoring, and export authorized reports.',
    points: [
      'Dedicated Organization Sign In & Workspace Registration',
      'Invitation management with expiration and revocation',
      'Role-scoped views that prevent accidental privilege changes',
      'Formula-safe CSV exports for evaluations and org usage',
    ],
    ctaLabel: 'Register Organization',
    ctaHref: '/organization/register',
  },
  {
    id: 'engineering',
    icon: Cpu,
    badge: 'For Engineering Leaders',
    title: 'Maintain technical rigor, fairness, and full auditability.',
    description:
      'Replace ad-hoc spreadsheets with immutable published snapshots, rubric-based grading, isolated code-execution architecture, and self-hosted AI support.',
    points: [
      'Immutable assessment versions protect evaluation consistency',
      'Self-host with local Ollama models to keep data internal',
      'Human-in-the-loop review required for all AI-generated drafts',
      'Full audit trail covering role edits, invites, and score overrides',
    ],
    ctaLabel: 'Explore Security',
    ctaHref: '/security',
  },
  {
    id: 'candidates',
    icon: Users,
    badge: 'For Candidates',
    title: 'A fair, focused environment built to respect your time.',
    description:
      'Manage your profile and invitations in one place, complete exams without distracting clutter, and practice with transparent AI feedback.',
    points: [
      'Clear instructions, prominent timers, and reliable autosave',
      'Question flagging and easy section navigation during exams',
      'Personal analytics tracking completed assessments and trends',
      'AI practice interviews strictly separated from hiring decisions',
    ],
    ctaLabel: 'Create Candidate Account',
    ctaHref: '/register',
  },
];

export default function SolutionsPage() {
  return (
    <MarketingShell>
      <section className="border-b border-sf-border py-16 sm:py-20">
        <div className="mx-auto max-w-5xl px-5 text-center sm:px-6">
          <Badge variant="cyan">Solutions</Badge>
          <h1 className="mt-4 text-4xl font-bold tracking-tight text-sf-text sm:text-5xl">
            Tailored workflows for every role in technical hiring.
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-base text-sf-muted sm:text-lg">
            Whether you coordinate hiring pipelines, set engineering bars, or showcase your skills
            as a candidate, SkillForge AI adapts to your workflow.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl space-y-8 px-5 py-16 sm:px-6 lg:px-8">
        {SOLUTIONS.map((sol) => {
          const Icon = sol.icon;
          return (
            <div
              key={sol.id}
              id={sol.id}
              className="sf-card scroll-mt-24 p-7 sm:p-10"
            >
              <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
                <div className="max-w-xl">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#7C5CFF]/30 bg-[#7C5CFF]/15 text-[#A78BFA]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <Badge variant="accent" className="mt-4">
                    {sol.badge}
                  </Badge>
                  <h2 className="mt-3 text-2xl font-bold text-sf-text">{sol.title}</h2>
                  <p className="mt-3 text-sm leading-relaxed text-sf-muted">{sol.description}</p>
                  <div className="mt-6">
                    <Link href={sol.ctaHref}>
                      <Button>
                        {sol.ctaLabel}
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    </Link>
                  </div>
                </div>
                <ul className="grid gap-3 lg:w-[420px]">
                  {sol.points.map((point) => (
                    <li
                      key={point}
                      className="flex items-start gap-2.5 rounded-xl border border-sf-border bg-sf-bg/60 p-4 text-sm text-sf-text"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#38BDF8]" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          );
        })}
      </section>
    </MarketingShell>
  );
}

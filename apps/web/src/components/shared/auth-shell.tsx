'use client';

import { Building2, Code2, ShieldCheck, Sparkles, UserCheck } from 'lucide-react';
import type { ReactNode } from 'react';
import { SkillForgeLogo } from '@/components/ui/logo';
import { MotionPage } from '@/components/ui/motion';
import { ThemeToggle } from '@/components/ui/theme-toggle';

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
  variant?: 'candidate' | 'organization' | 'default';
}

const HIGHLIGHTS = {
  candidate: [
    {
      icon: Code2,
      title: 'Distraction-free exams',
      description: 'Clean coding, MCQ, and SQL assessments with real-time autosave and server timers.',
    },
    {
      icon: Sparkles,
      title: 'AI Interview Practice',
      description: 'Prepare with structured technical interviews and personalized skill feedback.',
    },
    {
      icon: UserCheck,
      title: 'Transparent progress',
      description: 'Track completed assessments, scores, and skill growth in one calm workspace.',
    },
  ],
  organization: [
    {
      icon: Building2,
      title: 'Multi-tenant isolation',
      description: 'Strict organization-scoped RBAC across assessments, candidates, and reports.',
    },
    {
      icon: Sparkles,
      title: 'AI-assisted authoring',
      description: 'Generate draft questions and blueprints using Gemini, Ollama, or local providers.',
    },
    {
      icon: ShieldCheck,
      title: 'Auditable evaluations',
      description: 'Automated grading with immutable snapshots, human review, and full audit logs.',
    },
  ],
  default: [
    {
      icon: ShieldCheck,
      title: 'Security first',
      description: 'Argon2id hashing, rotating HTTP-only refresh cookies, and instant revocation.',
    },
    {
      icon: Code2,
      title: 'Built for engineering teams',
      description: 'Evaluate real technical depth with structured rubrics and clear analytics.',
    },
    {
      icon: Sparkles,
      title: 'Provider-independent AI',
      description: 'Run with Gemini, local Ollama, or deterministic mock mode with zero lock-in.',
    },
  ],
};

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
  variant = 'default',
}: AuthShellProps) {
  const isOrg = variant === 'organization';
  const items = HIGHLIGHTS[variant];

  return (
    <div className="relative flex min-h-screen bg-sf-bg text-sf-text">
      {/* Left Brand & Messaging Split Panel */}
      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden border-r border-sf-border bg-[#080B14] p-12 text-white lg:flex xl:p-16">
        {/* Subtle Animated Aurora Background */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -left-24 -top-24 h-[520px] w-[520px] rounded-full blur-[120px] animate-sf-aurora ${
            isOrg ? 'bg-[#7C5CFF]/35' : 'bg-[#38BDF8]/25'
          }`}
        />
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -bottom-32 right-0 h-[460px] w-[460px] rounded-full blur-[120px] animate-sf-aurora ${
            isOrg ? 'bg-[#38BDF8]/22' : 'bg-[#7C5CFF]/32'
          }`}
          style={{ animationDelay: '-6s' }}
        />
        <div
          aria-hidden="true"
          className="sf-grid-bg pointer-events-none absolute inset-0 opacity-25 [mask-image:radial-gradient(ellipse_at_center,black_30%,transparent_75%)]"
        />

        <div className="relative z-10">
          <SkillForgeLogo
            subtitle={isOrg ? 'Organization Workspace' : variant === 'candidate' ? 'Candidate Portal' : 'Assessment Platform'}
          />
        </div>

        <div className="relative z-10 max-w-lg space-y-8">
          <div>
            <span
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-wider ${
                isOrg
                  ? 'border-[#7C5CFF]/40 bg-[#7C5CFF]/15 text-[#C4B5FD]'
                  : 'border-[#38BDF8]/40 bg-[#38BDF8]/15 text-[#7DD3FC]'
              }`}
            >
              {isOrg ? 'For Hiring Teams' : variant === 'candidate' ? 'For Candidates' : 'SkillForge AI'}
            </span>
            <h2 className="mt-5 text-4xl font-bold leading-tight tracking-tight text-white">
              {isOrg
                ? 'Hire stronger engineers with structured, verifiable signal.'
                : 'Show your real engineering skills in a focused workspace.'}
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-400">
              {isOrg
                ? 'Create multi-format technical assessments, automate evaluation pipelines, and collaborate securely across your hiring organization.'
                : 'Complete technical assessments, practice AI-assisted interviews, and review transparent performance insights.'}
            </p>
          </div>

          <div className="space-y-4">
            {items.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3.5 rounded-xl border border-white/10 bg-white/[0.03] p-4 backdrop-blur-sm"
                >
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                      isOrg
                        ? 'border-[#7C5CFF]/30 bg-[#7C5CFF]/15 text-[#A78BFA]'
                        : 'border-[#38BDF8]/30 bg-[#38BDF8]/15 text-[#38BDF8]'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">{item.title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                      {item.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-500">
          SkillForge AI · Multi-tenant Technical Assessment &amp; Interview Platform
        </p>
      </div>

      {/* Right Authentication Form Panel */}
      <div className="relative flex w-full flex-col items-center justify-center px-5 py-10 sm:px-8 lg:w-1/2">
        <div className="absolute right-5 top-5 flex items-center gap-2">
          <ThemeToggle />
        </div>

        <div className="mb-7 lg:hidden">
          <SkillForgeLogo
            subtitle={isOrg ? 'Organization Workspace' : variant === 'candidate' ? 'Candidate Portal' : undefined}
          />
        </div>

        <MotionPage className="w-full max-w-[440px]">
          <div className="sf-glass rounded-2xl border border-sf-border-strong p-7 shadow-sf-elevated sm:p-9">
            <div className="mb-6">
              <h1 className="text-2xl font-bold tracking-tight text-sf-text">{title}</h1>
              <p className="mt-1.5 text-sm leading-relaxed text-sf-muted">{subtitle}</p>
            </div>

            {children}

            {footer && (
              <div className="mt-6 border-t border-sf-border pt-5 text-center text-sm text-sf-muted">
                {footer}
              </div>
            )}
          </div>
        </MotionPage>
      </div>
    </div>
  );
}

'use client';

import { useParams } from 'next/navigation';
import { Activity, ArrowRight, FileText, Gauge, ShieldCheck, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { OrgShell } from '@/components/shared/org-shell';
import { PageHeader } from '@/components/ui/page-header';

export default function OrgAiStudioPage() {
  const { id } = useParams<{ id: string }>();
  const tools = [
    {
      href: `/organizations/${id}/ai/question-generator`,
      title: 'Question Generator',
      desc: 'Generate draft MCQ, true/false, short-answer, and coding questions for human review.',
      icon: Sparkles,
      accent: 'border-[#7C5CFF]/30 bg-[#7C5CFF]/15 text-[#A78BFA]',
    },
    {
      href: `/organizations/${id}/ai/assessment-generator`,
      title: 'Assessment Generator',
      desc: 'Generate draft assessment blueprints with skill sections and time allocations.',
      icon: FileText,
      accent: 'border-[#38BDF8]/30 bg-[#38BDF8]/15 text-[#38BDF8]',
    },
    {
      href: `/organizations/${id}/ai/performance`,
      title: 'Performance Analyzer',
      desc: 'Evidence-based insights from completed evaluations in your organization.',
      icon: Activity,
      accent: 'border-emerald-500/30 bg-emerald-500/15 text-emerald-400',
    },
    {
      href: `/organizations/${id}/ai/usage`,
      title: 'AI Usage & Quotas',
      desc: 'Monitor provider requests, tokens, feature breakdown, and daily limits.',
      icon: Gauge,
      accent: 'border-amber-500/30 bg-amber-500/15 text-amber-400',
    },
  ];

  return (
    <OrgShell organizationId={id}>
      <div className="space-y-6">
        <div className="sf-glass relative overflow-hidden rounded-2xl border border-[#7C5CFF]/25 p-6 sm:p-8">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-[#7C5CFF]/25 blur-[90px] animate-sf-aurora"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-24 left-12 h-56 w-56 rounded-full bg-[#38BDF8]/15 blur-[90px] animate-sf-aurora"
            style={{ animationDelay: '-5s' }}
          />
          <div className="relative">
            <PageHeader
              eyebrow="AI Studio"
              title="Intelligent Assessment Workspace"
              description="Provider-independent AI tools supporting Gemini, local Ollama, and deterministic mock mode."
            />
            <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2 text-xs font-medium text-emerald-400">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              All AI-generated questions and blueprints are saved as drafts and require human review before publishing.
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {tools.map((tool) => {
            const Icon = tool.icon;
            return (
              <Link
                key={tool.href}
                href={tool.href}
                className="sf-card-interactive group flex flex-col justify-between p-6"
              >
                <div>
                  <div
                    className={`flex h-11 w-11 items-center justify-center rounded-xl border ${tool.accent}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h2 className="mt-4 text-base font-semibold text-sf-text group-hover:text-[#A78BFA] transition">
                    {tool.title}
                  </h2>
                  <p className="mt-1.5 text-sm leading-relaxed text-sf-muted">{tool.desc}</p>
                </div>
                <div className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-[#A78BFA]">
                  Open tool
                  <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </OrgShell>
  );
}

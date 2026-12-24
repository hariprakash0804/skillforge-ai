'use client';

import { useParams } from 'next/navigation';

import { Activity, FileText, Gauge, Sparkles } from 'lucide-react';
import Link from 'next/link';
import { OrgShell } from '@/components/shared/org-shell';

export default function OrgAiStudioPage() {
  const { id } = useParams<{ id: string }>();
  const tools = [
    {
      href: `/organizations/${id}/ai/question-generator`,
      title: 'Question Generator',
      desc: 'Generate draft MCQ, true/false, short-answer, and coding questions for human review.',
      icon: Sparkles,
    },
    {
      href: `/organizations/${id}/ai/assessment-generator`,
      title: 'Assessment Generator',
      desc: 'Generate draft assessment blueprints with skill sections and time allocations.',
      icon: FileText,
    },
    {
      href: `/organizations/${id}/ai/performance`,
      title: 'Performance Analyzer',
      desc: 'Evidence-based insights from completed evaluations in your organization.',
      icon: Activity,
    },
    {
      href: `/organizations/${id}/ai/usage`,
      title: 'AI Usage & Quotas',
      desc: 'Monitor provider requests, tokens, feature breakdown, and daily limits.',
      icon: Gauge,
    },
  ];

  return (
    <OrgShell organizationId={id}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">AI Studio</h1>
          <p className="mt-1 text-sm text-slate-600">
            Provider-independent AI tools. Generated content always requires human review before
            publishing.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {tools.map((tool) => {
            const Icon = tool.icon;
            return (
              <Link
                key={tool.href}
                href={tool.href}
                className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-brand-600/40"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-700">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="mt-4 text-base font-semibold text-navy-900">{tool.title}</h2>
                <p className="mt-1.5 text-sm text-slate-600">{tool.desc}</p>
              </Link>
            );
          })}
        </div>
      </div>
    </OrgShell>
  );
}

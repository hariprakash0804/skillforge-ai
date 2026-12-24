'use client';

import { useParams } from 'next/navigation';

import { useMutation } from '@tanstack/react-query';
import { Loader2, Sparkles } from 'lucide-react';
import { OrgShell } from '@/components/shared/org-shell';
import { analyzeOrgPerformance } from '@/services/ai';

export default function PerformanceAnalyzerPage() {
  const { id } = useParams<{ id: string }>();
  const mutation = useMutation({
    mutationFn: () => analyzeOrgPerformance(id),
  });

  return (
    <OrgShell organizationId={id}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-navy-900">AI Performance Analyzer</h1>
            <p className="mt-1 text-sm text-slate-600">
              Evidence-based insights computed solely from your organization&apos;s completed
              evaluations.
            </p>
          </div>
          <button
            type="button"
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending}
            className="inline-flex items-center gap-2 rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white"
          >
            {mutation.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            Analyze performance
          </button>
        </div>

        {mutation.data && (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs text-slate-500">Evaluations Analyzed</p>
                <p className="mt-1 text-3xl font-bold text-navy-900">
                  {mutation.data.evidence.evaluationCount}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs text-slate-500">Average Score</p>
                <p className="mt-1 text-3xl font-bold text-navy-900">
                  {mutation.data.evidence.averagePercentage ?? '—'}%
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs text-slate-500">Confidence</p>
                <p className="mt-1 text-3xl font-bold text-navy-900">
                  {Math.round(mutation.data.confidence * 100)}%
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-sm font-semibold text-navy-900">Recommendations</h2>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600">
                {mutation.data.recommendations.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
              <p className="mt-4 text-xs text-slate-400">
                Model: {mutation.data.provider} ({mutation.data.model}) · Generated{' '}
                {new Date(mutation.data.generatedAt).toLocaleString()}
              </p>
            </div>
          </div>
        )}
      </div>
    </OrgShell>
  );
}

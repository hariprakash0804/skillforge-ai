'use client';

import { useParams } from 'next/navigation';

import { QuestionType } from '@skillforge/shared-types';
import { Loader2, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { OrgShell } from '@/components/shared/org-shell';
import { generateAssessmentBlueprint } from '@/services/ai';

export default function AssessmentGeneratorPage() {
  const { id } = useParams<{ id: string }>();
  const [title, setTitle] = useState('Senior Backend Screening');
  const [skills, setSkills] = useState('NestJS, PostgreSQL, System Design');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<Awaited<
    ReturnType<typeof generateAssessmentBlueprint>
  > | null>(null);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await generateAssessmentBlueprint(id, {
        title,
        skills: skills
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        experienceLevel: 'Senior',
        durationMinutes,
        totalMarks: 100,
        questionCount: 10,
        questionTypes: [QuestionType.MCQ_SINGLE, QuestionType.CODING],
      });
      setResult(res);
    } finally {
      setLoading(false);
    }
  };

  return (
    <OrgShell organizationId={id}>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-navy-900">AI Assessment Generator</h1>
        <form
          onSubmit={handleGenerate}
          className="grid gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:grid-cols-2"
        >
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            className="rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
          />
          <input
            value={skills}
            onChange={(e) => setSkills(e.target.value)}
            required
            className="rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
          />
          <input
            type="number"
            min={10}
            value={durationMinutes}
            onChange={(e) => setDurationMinutes(Number(e.target.value))}
            className="rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            Generate blueprint
          </button>
        </form>

        {result && (
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
            <p className="text-xs font-semibold uppercase text-brand-600">
              Draft Blueprint · {result.provider} ({result.model})
            </p>
            <h2 className="mt-2 text-lg font-bold text-navy-900">{result.blueprint.title}</h2>
            <p className="mt-1 text-sm text-slate-600">{result.blueprint.description}</p>
            <ul className="mt-4 space-y-2">
              {result.blueprint.sections.map((s) => (
                <li
                  key={s.order}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm"
                >
                  <p className="font-semibold text-navy-900">{s.title}</p>
                  <p className="text-xs text-slate-500">
                    {s.description} · Suggested questions: {s.suggestedQuestionCount}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </OrgShell>
  );
}

'use client';

import { useParams } from 'next/navigation';

import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { OrgShell } from '@/components/shared/org-shell';
import { getAssessment } from '@/services/assessments';

export default function PreviewAssessmentPage() {
  const { id, assessmentId } = useParams<{ id: string; assessmentId: string }>();
  const query = useQuery({
    queryKey: ['assessment', id, assessmentId],
    queryFn: () => getAssessment(id, assessmentId),
  });

  return (
    <OrgShell organizationId={id}>
      <div className="mx-auto max-w-3xl space-y-6">
        <Link
          href={`/organizations/${id}/assessments/${assessmentId}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-navy-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Assessment
        </Link>

        {query.isLoading && (
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading preview...
          </div>
        )}

        {query.data && (
          <div className="space-y-6">
            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">
                Candidate Preview Mode
              </p>
              <h1 className="mt-2 text-2xl font-bold text-navy-900">{query.data.title}</h1>
              {query.data.instructions && (
                <p className="mt-3 whitespace-pre-wrap text-sm text-slate-600">
                  {query.data.instructions}
                </p>
              )}
              <p className="mt-4 text-xs text-slate-500">
                Duration: {query.data.durationMinutes} min · Total marks: {query.data.totalMarks}
              </p>
            </div>

            {(query.data.questions ?? []).map((link, idx) => (
              <article
                key={link.id ?? link.questionId}
                className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <div className="flex items-start justify-between gap-4">
                  <h2 className="text-base font-semibold text-navy-900">
                    Q{idx + 1}. {link.question?.title}
                  </h2>
                  <span className="shrink-0 rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                    {link.marksOverride ?? link.question?.marks} marks
                  </span>
                </div>
                <p className="mt-2 whitespace-pre-wrap text-sm text-slate-600">
                  {link.question?.description}
                </p>
                {link.question?.options && link.question.options.length > 0 && (
                  <ul className="mt-4 space-y-2">
                    {link.question.options.map((opt) => (
                      <li
                        key={opt.id ?? opt.order}
                        className="rounded-lg border border-slate-200 px-3.5 py-2 text-sm text-slate-700"
                      >
                        {opt.text}
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </OrgShell>
  );
}

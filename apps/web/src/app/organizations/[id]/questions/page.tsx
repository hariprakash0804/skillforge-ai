'use client';

import { useParams } from 'next/navigation';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { DifficultyLevel, QuestionType } from '@skillforge/shared-types';
import { Loader2, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { OrgShell } from '@/components/shared/org-shell';
import { ApiError } from '@/lib/api-client';
import { archiveQuestion, listQuestions } from '@/services/assessments';

export default function QuestionsListPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [type, setType] = useState<string>('');
  const [difficulty, setDifficulty] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ['questions', id, search, type, difficulty],
    queryFn: () =>
      listQuestions(id, {
        search: search || undefined,
        type: (type as QuestionType) || undefined,
        difficulty: (difficulty as DifficultyLevel) || undefined,
      }),
  });

  const deleteMutation = useMutation({
    mutationFn: (questionId: string) => archiveQuestion(id, questionId),
    onSuccess: () => {
      setErrorMsg(null);
      void queryClient.invalidateQueries({ queryKey: ['questions', id] });
    },
    onError: (err) => {
      setErrorMsg(err instanceof ApiError ? err.message : 'Failed to archive question.');
    },
  });

  return (
    <OrgShell organizationId={id}>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold text-navy-900">Question Bank</h1>
            <p className="mt-1 text-sm text-slate-600">
              Create and reuse technical questions across assessments.
            </p>
          </div>
          <Link
            href={`/organizations/${id}/questions/new`}
            className="inline-flex items-center gap-2 rounded-lg bg-navy-900 px-4 py-2 text-sm font-semibold text-white hover:bg-navy-800"
          >
            <Plus className="h-4 w-4" />
            New question
          </Link>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search questions..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm"
            />
          </div>
          <select
            value={type}
            onChange={(e) => setType(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All types</option>
            {Object.values(QuestionType).map((t) => (
              <option key={t} value={t}>
                {t.replace('_', ' ')}
              </option>
            ))}
          </select>
          <select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All difficulties</option>
            {Object.values(DifficultyLevel).map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        {errorMsg && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {errorMsg}
          </div>
        )}

        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          {query.isLoading ? (
            <div className="flex items-center gap-2 p-6 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading questions...
            </div>
          ) : (query.data?.items ?? []).length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">
              No questions found. Create your first question to build assessments.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Question</th>
                    <th className="px-5 py-3">Type</th>
                    <th className="px-5 py-3">Difficulty</th>
                    <th className="px-5 py-3">Marks</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(query.data?.items ?? []).map((q) => (
                    <tr key={q.id}>
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-navy-900">{q.title}</p>
                        <p className="text-xs text-slate-500">{q.category}</p>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-600">
                        {q.type.replace('_', ' ')}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                          {q.difficulty}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-slate-700">{q.marks}</td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <Link
                            href={`/organizations/${id}/questions/${q.id}/edit`}
                            className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50"
                            aria-label={`Edit ${q.title}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => deleteMutation.mutate(q.id)}
                            className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                            aria-label={`Archive ${q.title}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </OrgShell>
  );
}

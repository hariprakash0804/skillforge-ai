'use client';

import { useQuery } from '@tanstack/react-query';
import {
  AssessmentStatus,
  type AssessmentSummary,
  type QuestionSummary,
} from '@skillforge/shared-types';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  GripVertical,
  Loader2,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { listQuestions, type AssessmentPayload } from '@/services/assessments';

interface AssessmentBuilderProps {
  organizationId: string;
  initial?: AssessmentSummary;
  onSave: (payload: AssessmentPayload) => Promise<void>;
  saveLabel: string;
}

interface SelectedQuestion {
  question: QuestionSummary;
  marksOverride?: number;
}

export function AssessmentBuilder({
  organizationId,
  initial,
  onSave,
  saveLabel,
}: AssessmentBuilderProps) {
  const isReadOnly = initial && initial.status !== AssessmentStatus.DRAFT;

  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [instructions, setInstructions] = useState(initial?.instructions ?? '');
  const [durationMinutes, setDurationMinutes] = useState(initial?.durationMinutes ?? 60);
  const [passingMarks, setPassingMarks] = useState(initial?.passingMarks ?? 0);
  const [randomizeQuestions, setRandomizeQuestions] = useState(
    initial?.randomizeQuestions ?? false,
  );
  const [randomizeOptions, setRandomizeOptions] = useState(initial?.randomizeOptions ?? false);
  const [allowBackNavigation, setAllowBackNavigation] = useState(
    initial?.allowBackNavigation ?? true,
  );
  const [maxAttempts, setMaxAttempts] = useState(initial?.maxAttempts ?? 1);

  const [selected, setSelected] = useState<SelectedQuestion[]>(
    (initial?.questions ?? [])
      .filter((link) => Boolean(link.question))
      .map((link) => ({
        question: link.question as QuestionSummary,
        marksOverride: link.marksOverride ?? undefined,
      })),
  );

  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const bankQuery = useQuery({
    queryKey: ['questions-picker', organizationId, pickerSearch],
    queryFn: () => listQuestions(organizationId, { search: pickerSearch, limit: 50 }),
    enabled: pickerOpen,
  });

  const totalMarks = selected.reduce(
    (sum, item) => sum + (item.marksOverride ?? item.question.marks),
    0,
  );

  const moveItem = (from: number, to: number) => {
    if (to < 0 || to >= selected.length || from === to) return;
    setSelected((prev) => {
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (title.trim().length < 3) {
      setError('Assessment title must be at least 3 characters.');
      return;
    }
    if (durationMinutes < 1) {
      setError('Duration must be at least 1 minute.');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        title: title.trim(),
        description: description.trim() || undefined,
        instructions: instructions.trim() || undefined,
        durationMinutes: Number(durationMinutes),
        passingMarks: Number(passingMarks),
        randomizeQuestions,
        randomizeOptions,
        allowBackNavigation,
        maxAttempts: Number(maxAttempts),
        questions: selected.map((item, idx) => ({
          questionId: item.question.id,
          order: idx,
          marksOverride: item.marksOverride,
        })),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save assessment.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {isReadOnly && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          This assessment is <strong>{initial.status}</strong> and cannot be modified. Duplicate it
          to create an editable draft.
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="grid gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="a-title" className="mb-1.5 block text-sm font-medium text-slate-700">
            Assessment title
          </label>
          <input
            id="a-title"
            required
            disabled={isReadOnly}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Senior Frontend Engineer Screening"
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm disabled:bg-slate-50"
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="a-desc" className="mb-1.5 block text-sm font-medium text-slate-700">
            Description
          </label>
          <textarea
            id="a-desc"
            rows={2}
            disabled={isReadOnly}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm disabled:bg-slate-50"
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="a-inst" className="mb-1.5 block text-sm font-medium text-slate-700">
            Candidate instructions
          </label>
          <textarea
            id="a-inst"
            rows={3}
            disabled={isReadOnly}
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm disabled:bg-slate-50"
          />
        </div>

        <div>
          <label htmlFor="a-dur" className="mb-1.5 block text-sm font-medium text-slate-700">
            Duration (minutes)
          </label>
          <input
            id="a-dur"
            type="number"
            min={1}
            max={480}
            disabled={isReadOnly}
            value={durationMinutes}
            onChange={(e) => setDurationMinutes(Number(e.target.value))}
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm disabled:bg-slate-50"
          />
        </div>

        <div>
          <label htmlFor="a-pass" className="mb-1.5 block text-sm font-medium text-slate-700">
            Passing marks <span className="text-slate-400">(Total: {totalMarks})</span>
          </label>
          <input
            id="a-pass"
            type="number"
            min={0}
            step={0.25}
            disabled={isReadOnly}
            value={passingMarks}
            onChange={(e) => setPassingMarks(Number(e.target.value))}
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm disabled:bg-slate-50"
          />
        </div>

        <div>
          <label htmlFor="a-att" className="mb-1.5 block text-sm font-medium text-slate-700">
            Max attempts
          </label>
          <input
            id="a-att"
            type="number"
            min={1}
            max={10}
            disabled={isReadOnly}
            value={maxAttempts}
            onChange={(e) => setMaxAttempts(Number(e.target.value))}
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm disabled:bg-slate-50"
          />
        </div>

        <div className="flex flex-col justify-center gap-2 text-sm text-slate-700">
          <label className="inline-flex items-center gap-2">
            <input
              type="checkbox"
              disabled={isReadOnly}
              checked={randomizeQuestions}
              onChange={(e) => setRandomizeQuestions(e.target.checked)}
            />
            Randomize question order
          </label>
          <label className="inline-flex items-center gap-2">
            <input
              type="checkbox"
              disabled={isReadOnly}
              checked={randomizeOptions}
              onChange={(e) => setRandomizeOptions(e.target.checked)}
            />
            Randomize MCQ options
          </label>
          <label className="inline-flex items-center gap-2">
            <input
              type="checkbox"
              disabled={isReadOnly}
              checked={allowBackNavigation}
              onChange={(e) => setAllowBackNavigation(e.target.checked)}
            />
            Allow back navigation
          </label>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-navy-900">
              Questions ({selected.length})
            </h2>
            <p className="text-xs text-slate-500">
              Drag rows or use arrows to reorder. Total marks: {totalMarks}
            </p>
          </div>
          {!isReadOnly && (
            <button
              type="button"
              onClick={() => setPickerOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-navy-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Add from Question Bank
            </button>
          )}
        </div>

        {selected.length === 0 ? (
          <p className="mt-4 rounded-lg border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
            No questions assigned yet. Click &ldquo;Add from Question Bank&rdquo; to attach
            questions.
          </p>
        ) : (
          <div className="mt-4 space-y-2">
            {selected.map((item, idx) => (
              <div
                key={item.question.id}
                draggable={!isReadOnly}
                onDragStart={() => setDragIndex(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIndex !== null) moveItem(dragIndex, idx);
                  setDragIndex(null);
                }}
                className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5"
              >
                <GripVertical className="h-4 w-4 shrink-0 text-slate-400" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-navy-900">
                    {idx + 1}. {item.question.title}
                  </p>
                  <p className="text-xs text-slate-500">
                    {item.question.type.replace('_', ' ')} · {item.question.difficulty} ·{' '}
                    {item.question.category}
                  </p>
                </div>

                <input
                  type="number"
                  min={0.25}
                  step={0.25}
                  disabled={isReadOnly}
                  aria-label={`Marks for ${item.question.title}`}
                  value={item.marksOverride ?? item.question.marks}
                  onChange={(e) =>
                    setSelected((prev) =>
                      prev.map((s, i) =>
                        i === idx ? { ...s, marksOverride: Number(e.target.value) } : s,
                      ),
                    )
                  }
                  className="w-20 rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                />

                {!isReadOnly && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Move up"
                      onClick={() => moveItem(idx, idx - 1)}
                      className="rounded p-1 text-slate-500 hover:bg-slate-200"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="Move down"
                      onClick={() => moveItem(idx, idx + 1)}
                      className="rounded p-1 text-slate-500 hover:bg-slate-200"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove ${item.question.title}`}
                      onClick={() =>
                        setSelected((prev) => prev.filter((s) => s.question.id !== item.question.id))
                      }
                      className="rounded p-1 text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {!isReadOnly && (
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-navy-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {saveLabel}
          </button>
        </div>
      )}

      {pickerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
        >
          <div className="flex max-h-[80vh] w-full max-w-2xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h3 className="text-base font-semibold text-navy-900">Select Questions</h3>
              <button
                type="button"
                aria-label="Close question picker"
                onClick={() => setPickerOpen(false)}
                className="rounded-lg p-1 text-sf-subtle hover:bg-sf-elevated hover:text-sf-text"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="border-b border-slate-100 px-5 py-3">
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  value={pickerSearch}
                  onChange={(e) => setPickerSearch(e.target.value)}
                  placeholder="Search questions..."
                  className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
                />
              </div>
            </div>
            <div className="flex-1 overflow-y-auto p-5">
              {bankQuery.isLoading ? (
                <p className="text-sm text-slate-500">Loading questions...</p>
              ) : (bankQuery.data?.items ?? []).length === 0 ? (
                <p className="text-sm text-slate-500">No matching questions found.</p>
              ) : (
                <div className="space-y-2">
                  {(bankQuery.data?.items ?? []).map((q) => {
                    const alreadyAdded = selected.some((s) => s.question.id === q.id);
                    return (
                      <div
                        key={q.id}
                        className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 p-3"
                      >
                        <div>
                          <p className="text-sm font-medium text-navy-900">{q.title}</p>
                          <p className="text-xs text-slate-500">
                            {q.type.replace('_', ' ')} · {q.difficulty} · {q.category} · {q.marks}{' '}
                            marks
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={alreadyAdded}
                          onClick={() => setSelected((prev) => [...prev, { question: q }])}
                          className="rounded-lg bg-navy-900 px-3 py-1.5 text-xs font-medium text-white disabled:bg-slate-200 disabled:text-slate-500"
                        >
                          {alreadyAdded ? 'Added' : 'Add'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </form>
  );
}

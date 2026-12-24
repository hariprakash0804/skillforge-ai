'use client';

import {
  DifficultyLevel,
  QuestionType,
  type QuestionOptionItem,
  type QuestionSummary,
  type TestCaseItem,
} from '@skillforge/shared-types';
import { AlertCircle, Loader2, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import type { QuestionPayload } from '@/services/assessments';

interface QuestionEditorProps {
  initial?: QuestionSummary;
  onSubmit: (payload: QuestionPayload) => Promise<void>;
  submitLabel: string;
}

const DEFAULT_OPTIONS: QuestionOptionItem[] = [
  { text: '', order: 0 },
  { text: '', order: 1 },
];

const DEFAULT_TEST_CASES: TestCaseItem[] = [
  { input: '', expectedOutput: '', isHidden: false, order: 0 },
];

export function QuestionEditor({ initial, onSubmit, submitLabel }: QuestionEditorProps) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [type, setType] = useState<QuestionType>(initial?.type ?? QuestionType.MCQ_SINGLE);
  const [difficulty, setDifficulty] = useState<DifficultyLevel>(
    initial?.difficulty ?? DifficultyLevel.MEDIUM,
  );
  const [category, setCategory] = useState(initial?.category ?? '');
  const [tagsInput, setTagsInput] = useState(initial?.tags.join(', ') ?? '');
  const [marks, setMarks] = useState(initial?.marks ?? 1);
  const [negativeMarks, setNegativeMarks] = useState(initial?.negativeMarks ?? 0);
  const [estimatedTimeMinutes, setEstimatedTimeMinutes] = useState(
    initial?.estimatedTimeMinutes ?? 2,
  );
  const [explanation, setExplanation] = useState(initial?.explanation ?? '');

  // MCQ
  const [options, setOptions] = useState<QuestionOptionItem[]>(
    initial?.options?.length ? initial.options : DEFAULT_OPTIONS,
  );
  const [correctSingle, setCorrectSingle] = useState<number>(
    typeof initial?.answerKey?.correctOptionOrder === 'number'
      ? initial.answerKey.correctOptionOrder
      : 0,
  );
  const [correctMultiple, setCorrectMultiple] = useState<number[]>(
    Array.isArray(initial?.answerKey?.correctOptionOrders)
      ? (initial.answerKey.correctOptionOrders as number[])
      : [0],
  );

  // True/False
  const [trueFalseAnswer, setTrueFalseAnswer] = useState<boolean>(
    typeof initial?.answerKey?.correctAnswer === 'boolean'
      ? initial.answerKey.correctAnswer
      : true,
  );

  // Short Answer
  const [expectedAnswer, setExpectedAnswer] = useState<string>(
    typeof initial?.answerKey?.expectedAnswer === 'string'
      ? initial.answerKey.expectedAnswer
      : '',
  );
  const [acceptedAlternatives, setAcceptedAlternatives] = useState<string>(
    Array.isArray(initial?.answerKey?.acceptedAlternatives)
      ? (initial.answerKey.acceptedAlternatives as string[]).join(', ')
      : '',
  );

  // Coding
  const [inputFormat, setInputFormat] = useState(initial?.codingConfig?.inputFormat ?? '');
  const [outputFormat, setOutputFormat] = useState(initial?.codingConfig?.outputFormat ?? '');
  const [constraints, setConstraints] = useState(initial?.codingConfig?.constraints ?? '');
  const [supportedLanguages, setSupportedLanguages] = useState(
    initial?.codingConfig?.supportedLanguages.join(', ') ?? 'javascript, typescript, python',
  );
  const [starterCode, setStarterCode] = useState(
    initial?.codingConfig?.starterCode?.javascript ?? 'function solve(input) {\n  \n}\n',
  );
  const [timeLimitMs, setTimeLimitMs] = useState(initial?.codingConfig?.timeLimitMs ?? 2000);
  const [memoryLimitMb, setMemoryLimitMb] = useState(initial?.codingConfig?.memoryLimitMb ?? 256);
  const [testCases, setTestCases] = useState<TestCaseItem[]>(
    initial?.testCases?.length ? initial.testCases : DEFAULT_TEST_CASES,
  );

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (title.trim().length < 3) {
      setError('Title must be at least 3 characters.');
      return;
    }
    if (!category.trim()) {
      setError('Category is required.');
      return;
    }

    const payload: QuestionPayload = {
      title: title.trim(),
      description: description.trim(),
      type,
      difficulty,
      category: category.trim(),
      tags: tagsInput
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      marks: Number(marks),
      negativeMarks: Number(negativeMarks),
      estimatedTimeMinutes: Number(estimatedTimeMinutes),
      explanation: explanation.trim() || undefined,
    };

    if (type === QuestionType.MCQ_SINGLE) {
      const cleaned = options.filter((o) => o.text.trim());
      if (cleaned.length < 2) {
        setError('Add at least 2 options for a single-choice question.');
        return;
      }
      payload.options = cleaned.map((o, idx) => ({ text: o.text.trim(), order: idx }));
      payload.answerKey = { correctOptionOrder: correctSingle };
    } else if (type === QuestionType.MCQ_MULTIPLE) {
      const cleaned = options.filter((o) => o.text.trim());
      if (cleaned.length < 2) {
        setError('Add at least 2 options for a multiple-choice question.');
        return;
      }
      if (correctMultiple.length === 0) {
        setError('Select at least one correct option.');
        return;
      }
      payload.options = cleaned.map((o, idx) => ({ text: o.text.trim(), order: idx }));
      payload.answerKey = { correctOptionOrders: correctMultiple };
    } else if (type === QuestionType.TRUE_FALSE) {
      payload.answerKey = { correctAnswer: trueFalseAnswer };
    } else if (type === QuestionType.SHORT_ANSWER) {
      if (!expectedAnswer.trim()) {
        setError('Expected answer is required.');
        return;
      }
      payload.answerKey = {
        expectedAnswer: expectedAnswer.trim(),
        acceptedAlternatives: acceptedAlternatives
          .split(',')
          .map((a) => a.trim())
          .filter(Boolean),
      };
    } else if (type === QuestionType.CODING) {
      if (testCases.length === 0) {
        setError('Add at least one test case for coding questions.');
        return;
      }
      const langs = supportedLanguages
        .split(',')
        .map((l) => l.trim().toLowerCase())
        .filter(Boolean);
      payload.codingConfig = {
        inputFormat: inputFormat.trim() || undefined,
        outputFormat: outputFormat.trim() || undefined,
        constraints: constraints.trim() || undefined,
        supportedLanguages: langs.length ? langs : ['javascript'],
        starterCode: { javascript: starterCode },
        timeLimitMs: Number(timeLimitMs),
        memoryLimitMb: Number(memoryLimitMb),
      };
      payload.testCases = testCases.map((tc, idx) => ({
        input: tc.input,
        expectedOutput: tc.expectedOutput,
        isHidden: tc.isHidden,
        order: idx,
      }));
    }

    setSubmitting(true);
    try {
      await onSubmit(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save question.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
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
          <label htmlFor="q-title" className="mb-1.5 block text-sm font-medium text-slate-700">
            Question title
          </label>
          <input
            id="q-title"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Binary Search Time Complexity"
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="q-desc" className="mb-1.5 block text-sm font-medium text-slate-700">
            Prompt / Description
          </label>
          <textarea
            id="q-desc"
            required
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
          />
        </div>

        <div>
          <label htmlFor="q-type" className="mb-1.5 block text-sm font-medium text-slate-700">
            Type
          </label>
          <select
            id="q-type"
            value={type}
            onChange={(e) => setType(e.target.value as QuestionType)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
          >
            {Object.values(QuestionType).map((t) => (
              <option key={t} value={t}>
                {t.replace('_', ' ')}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="q-diff" className="mb-1.5 block text-sm font-medium text-slate-700">
            Difficulty
          </label>
          <select
            id="q-diff"
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
            className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
          >
            {Object.values(DifficultyLevel).map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="q-cat" className="mb-1.5 block text-sm font-medium text-slate-700">
            Category
          </label>
          <input
            id="q-cat"
            required
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="Algorithms, TypeScript, SQL..."
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
          />
        </div>

        <div>
          <label htmlFor="q-tags" className="mb-1.5 block text-sm font-medium text-slate-700">
            Tags <span className="text-slate-400">(comma-separated)</span>
          </label>
          <input
            id="q-tags"
            value={tagsInput}
            onChange={(e) => setTagsInput(e.target.value)}
            placeholder="dsa, arrays, optimization"
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
          />
        </div>

        <div className="grid grid-cols-3 gap-3 sm:col-span-2">
          <div>
            <label htmlFor="q-marks" className="mb-1.5 block text-sm font-medium text-slate-700">
              Marks
            </label>
            <input
              id="q-marks"
              type="number"
              min={0.25}
              step={0.25}
              value={marks}
              onChange={(e) => setMarks(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="q-neg" className="mb-1.5 block text-sm font-medium text-slate-700">
              Negative marks
            </label>
            <input
              id="q-neg"
              type="number"
              min={0}
              step={0.25}
              value={negativeMarks}
              onChange={(e) => setNegativeMarks(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="q-time" className="mb-1.5 block text-sm font-medium text-slate-700">
              Est. mins
            </label>
            <input
              id="q-time"
              type="number"
              min={1}
              value={estimatedTimeMinutes}
              onChange={(e) => setEstimatedTimeMinutes(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>
      </div>

      {(type === QuestionType.MCQ_SINGLE || type === QuestionType.MCQ_MULTIPLE) && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-navy-900">Options & Answer Key</h2>
            <button
              type="button"
              onClick={() => setOptions((prev) => [...prev, { text: '', order: prev.length }])}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Add option
            </button>
          </div>
          <div className="mt-4 space-y-2.5">
            {options.map((opt, idx) => (
              <div key={idx} className="flex items-center gap-2.5">
                {type === QuestionType.MCQ_SINGLE ? (
                  <input
                    type="radio"
                    name="correctSingle"
                    checked={correctSingle === idx}
                    onChange={() => setCorrectSingle(idx)}
                    aria-label={`Mark option ${idx + 1} as correct`}
                  />
                ) : (
                  <input
                    type="checkbox"
                    checked={correctMultiple.includes(idx)}
                    onChange={(e) =>
                      setCorrectMultiple((prev) =>
                        e.target.checked ? [...prev, idx] : prev.filter((i) => i !== idx),
                      )
                    }
                    aria-label={`Toggle option ${idx + 1} as correct`}
                  />
                )}
                <input
                  value={opt.text}
                  onChange={(e) =>
                    setOptions((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, text: e.target.value } : item)),
                    )
                  }
                  placeholder={`Option ${idx + 1}`}
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                {options.length > 2 && (
                  <button
                    type="button"
                    aria-label={`Remove option ${idx + 1}`}
                    onClick={() => setOptions((prev) => prev.filter((_, i) => i !== idx))}
                    className="rounded-lg border border-red-200 p-2 text-red-600 hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {type === QuestionType.TRUE_FALSE && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold text-navy-900">Correct Answer</h2>
          <div className="mt-3 flex gap-4">
            <label className="inline-flex items-center gap-2 text-sm">
              <input
                type="radio"
                checked={trueFalseAnswer === true}
                onChange={() => setTrueFalseAnswer(true)}
              />
              True
            </label>
            <label className="inline-flex items-center gap-2 text-sm">
              <input
                type="radio"
                checked={trueFalseAnswer === false}
                onChange={() => setTrueFalseAnswer(false)}
              />
              False
            </label>
          </div>
        </div>
      )}

      {type === QuestionType.SHORT_ANSWER && (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold text-navy-900">Expected Answer</h2>
          <input
            value={expectedAnswer}
            onChange={(e) => setExpectedAnswer(e.target.value)}
            placeholder="Primary expected answer"
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
          />
          <input
            value={acceptedAlternatives}
            onChange={(e) => setAcceptedAlternatives(e.target.value)}
            placeholder="Accepted alternatives (comma-separated)"
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
          />
        </div>
      )}

      {type === QuestionType.CODING && (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-semibold text-navy-900">Coding Configuration & Test Cases</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              value={inputFormat}
              onChange={(e) => setInputFormat(e.target.value)}
              placeholder="Input format"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              value={outputFormat}
              onChange={(e) => setOutputFormat(e.target.value)}
              placeholder="Output format"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              value={constraints}
              onChange={(e) => setConstraints(e.target.value)}
              placeholder="Constraints (e.g. 1 <= n <= 10^5)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              value={supportedLanguages}
              onChange={(e) => setSupportedLanguages(e.target.value)}
              placeholder="Supported languages (comma-separated)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="number"
              value={timeLimitMs}
              onChange={(e) => setTimeLimitMs(Number(e.target.value))}
              placeholder="Time limit (ms)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="number"
              value={memoryLimitMb}
              onChange={(e) => setMemoryLimitMb(Number(e.target.value))}
              placeholder="Memory limit (MB)"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">
              Starter code (JavaScript)
            </label>
            <textarea
              rows={5}
              value={starterCode}
              onChange={(e) => setStarterCode(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-slate-950 p-3 font-mono text-xs text-slate-100"
            />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-navy-900">Test Cases</h3>
              <button
                type="button"
                onClick={() =>
                  setTestCases((prev) => [
                    ...prev,
                    { input: '', expectedOutput: '', isHidden: false, order: prev.length },
                  ])
                }
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium hover:bg-slate-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Add test case
              </button>
            </div>

            {testCases.map((tc, idx) => (
              <div
                key={idx}
                className="grid gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2"
              >
                <textarea
                  rows={2}
                  value={tc.input}
                  onChange={(e) =>
                    setTestCases((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, input: e.target.value } : item)),
                    )
                  }
                  placeholder="Input"
                  className="rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                />
                <textarea
                  rows={2}
                  value={tc.expectedOutput}
                  onChange={(e) =>
                    setTestCases((prev) =>
                      prev.map((item, i) =>
                        i === idx ? { ...item, expectedOutput: e.target.value } : item,
                      ),
                    )
                  }
                  placeholder="Expected output"
                  className="rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs"
                />
                <div className="flex items-center justify-between sm:col-span-2">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-600">
                    <input
                      type="checkbox"
                      checked={tc.isHidden}
                      onChange={(e) =>
                        setTestCases((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, isHidden: e.target.checked } : item,
                          ),
                        )
                      }
                    />
                    Hidden test case
                  </label>
                  {testCases.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setTestCases((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-xs font-medium text-red-600 hover:underline"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <label htmlFor="q-expl" className="mb-1.5 block text-sm font-medium text-slate-700">
          Explanation <span className="text-slate-400">(optional, hidden from candidates)</span>
        </label>
        <textarea
          id="q-expl"
          rows={2}
          value={explanation}
          onChange={(e) => setExplanation(e.target.value)}
          className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
        />
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 rounded-lg bg-navy-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-800 disabled:opacity-60"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          {submitLabel}
        </button>
      </div>
    </form>
  );
}

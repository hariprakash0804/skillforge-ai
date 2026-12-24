'use client';

import { useQuery } from '@tanstack/react-query';
import { AttemptStatus, QuestionType } from '@skillforge/shared-types';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Loader2,
  Send,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ProtectedRoute } from '@/components/shared/protected-route';
import {
  getAttemptQuestions,
  saveAttemptAnswer,
  submitAttempt,
  toggleAttemptFlag,
} from '@/services/candidate';

function formatTimer(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function ExamPage({ params }: { params: { attemptId: string } }) {
  const { attemptId } = params;
  const router = useRouter();

  const query = useQuery({
    queryKey: ['attempt-questions', attemptId],
    queryFn: () => getAttemptQuestions(attemptId),
  });

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, Record<string, unknown>>>({});
  const [versions, setVersions] = useState<Record<string, number>>({});
  const [flags, setFlags] = useState<Record<string, boolean>>({});
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const initializedRef = useRef(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!query.data || initializedRef.current) return;
    initializedRef.current = true;
    const { attempt, answers: savedAnswers } = query.data;

    if (attempt.status !== AttemptStatus.IN_PROGRESS) {
      router.replace(`/candidate/attempts/${attemptId}/submitted`);
      return;
    }

    setRemainingSeconds(attempt.remainingSeconds);
    const ansMap: Record<string, Record<string, unknown>> = {};
    const verMap: Record<string, number> = {};
    const flagMap: Record<string, boolean> = {};
    for (const a of savedAnswers) {
      ansMap[a.questionId] = a.answer;
      verMap[a.questionId] = a.clientVersion;
      flagMap[a.questionId] = a.isFlagged;
    }
    setAnswers(ansMap);
    setVersions(verMap);
    setFlags(flagMap);
  }, [query.data, attemptId, router]);

  // Display countdown (server remains authoritative on every API call)
  useEffect(() => {
    if (remainingSeconds <= 0) return;
    const id = setInterval(() => {
      setRemainingSeconds((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [remainingSeconds > 0]);

  const persistAnswer = useCallback(
    async (questionId: string, answer: Record<string, unknown>) => {
      setSaveState('saving');
      try {
        const saved = await saveAttemptAnswer(attemptId, questionId, answer, versions[questionId]);
        setVersions((prev) => ({ ...prev, [questionId]: saved.clientVersion }));
        setSaveState('saved');
      } catch {
        setSaveState('error');
      }
    },
    [attemptId, versions],
  );

  const updateAnswer = (questionId: string, nextAnswer: Record<string, unknown>) => {
    setAnswers((prev) => ({ ...prev, [questionId]: nextAnswer }));
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      void persistAnswer(questionId, nextAnswer);
    }, 500);
  };

  const handleToggleFlag = async (questionId: string) => {
    try {
      const updated = await toggleAttemptFlag(attemptId, questionId);
      setFlags((prev) => ({ ...prev, [questionId]: updated.isFlagged }));
    } catch {
      // Ignore transient UI error
    }
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      await submitAttempt(attemptId);
      router.push(`/candidate/attempts/${attemptId}/submitted`);
    } finally {
      setSubmitting(false);
    }
  };

  const questions = query.data?.questions ?? [];
  const current = questions[currentIndex];
  const currentQ = current?.question;
  const currentAns = currentQ ? (answers[currentQ.id] ?? {}) : {};

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-slate-50">
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-3">
            <span className="text-sm font-semibold text-navy-900">SkillForge Assessment</span>

            <div className="flex items-center gap-4">
              <span className="text-xs text-slate-500">
                {saveState === 'saving' && 'Saving...'}
                {saveState === 'saved' && (
                  <span className="inline-flex items-center gap-1 text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Saved
                  </span>
                )}
                {saveState === 'error' && <span className="text-red-600">Save failed</span>}
              </span>

              <span
                aria-label="Time remaining"
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-sm font-semibold ${
                  remainingSeconds < 300
                    ? 'bg-red-50 text-red-700'
                    : 'bg-slate-100 text-navy-900'
                }`}
              >
                <Clock className="h-4 w-4" />
                {formatTimer(remainingSeconds)}
              </span>

              <button
                type="button"
                onClick={() => setConfirmSubmit(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <Send className="h-3.5 w-3.5" />
                Submit
              </button>
            </div>
          </div>
        </header>

        {query.isLoading ? (
          <div className="flex items-center justify-center p-16 text-sm text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            Loading exam...
          </div>
        ) : !currentQ ? (
          <div className="p-16 text-center text-sm text-slate-500">No questions available.</div>
        ) : (
          <div className="mx-auto flex max-w-7xl flex-col gap-6 px-6 py-8 lg:flex-row">
            <main className="min-w-0 flex-1 space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    Question {currentIndex + 1} of {questions.length} ·{' '}
                    {currentQ.type.replace('_', ' ')} · {current.marks} marks
                  </p>
                  <h1 className="mt-1 text-xl font-bold text-navy-900">{currentQ.title}</h1>
                </div>
                <button
                  type="button"
                  onClick={() => void handleToggleFlag(currentQ.id)}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium ${
                    flags[currentQ.id]
                      ? 'border-amber-300 bg-amber-50 text-amber-700'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Flag className="h-3.5 w-3.5" />
                  {flags[currentQ.id] ? 'Flagged' : 'Mark for review'}
                </button>
              </div>

              <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                {currentQ.description}
              </p>

              {currentQ.type === QuestionType.MCQ_SINGLE && (
                <div className="space-y-2.5">
                  {currentQ.options.map((opt) => (
                    <label
                      key={opt.order}
                      className={`flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 text-sm ${
                        currentAns.selectedOptionOrder === opt.order
                          ? 'border-brand-600 bg-brand-50 text-navy-900'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="radio"
                        name={`q-${currentQ.id}`}
                        checked={currentAns.selectedOptionOrder === opt.order}
                        onChange={() =>
                          updateAnswer(currentQ.id, { selectedOptionOrder: opt.order })
                        }
                      />
                      <span>{opt.text}</span>
                    </label>
                  ))}
                </div>
              )}

              {currentQ.type === QuestionType.MCQ_MULTIPLE && (
                <div className="space-y-2.5">
                  {currentQ.options.map((opt) => {
                    const selected = Array.isArray(currentAns.selectedOptionOrders)
                      ? (currentAns.selectedOptionOrders as number[])
                      : [];
                    const checked = selected.includes(opt.order);
                    return (
                      <label
                        key={opt.order}
                        className={`flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 text-sm ${
                          checked
                            ? 'border-brand-600 bg-brand-50 text-navy-900'
                            : 'border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? [...selected, opt.order]
                              : selected.filter((i) => i !== opt.order);
                            updateAnswer(currentQ.id, { selectedOptionOrders: next });
                          }}
                        />
                        <span>{opt.text}</span>
                      </label>
                    );
                  })}
                </div>
              )}

              {currentQ.type === QuestionType.TRUE_FALSE && (
                <div className="flex gap-4">
                  {[true, false].map((val) => (
                    <label
                      key={String(val)}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border px-5 py-3 text-sm font-medium ${
                        currentAns.value === val
                          ? 'border-brand-600 bg-brand-50 text-navy-900'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="radio"
                        checked={currentAns.value === val}
                        onChange={() => updateAnswer(currentQ.id, { value: val })}
                      />
                      {val ? 'True' : 'False'}
                    </label>
                  ))}
                </div>
              )}

              {currentQ.type === QuestionType.SHORT_ANSWER && (
                <textarea
                  rows={5}
                  value={typeof currentAns.text === 'string' ? currentAns.text : ''}
                  onChange={(e) => updateAnswer(currentQ.id, { text: e.target.value })}
                  placeholder="Type your answer here..."
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              )}

              {currentQ.type === QuestionType.CODING && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-slate-600">Language</label>
                    <select
                      value={
                        typeof currentAns.language === 'string'
                          ? currentAns.language
                          : (currentQ.codingConfig?.supportedLanguages[0] ?? 'javascript')
                      }
                      onChange={(e) =>
                        updateAnswer(currentQ.id, { ...currentAns, language: e.target.value })
                      }
                      className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs"
                    >
                      {(currentQ.codingConfig?.supportedLanguages ?? ['javascript']).map((lang) => (
                        <option key={lang} value={lang}>
                          {lang}
                        </option>
                      ))}
                    </select>
                  </div>

                  <textarea
                    rows={12}
                    value={
                      typeof currentAns.code === 'string'
                        ? currentAns.code
                        : (currentQ.codingConfig?.starterCode?.javascript ?? '')
                    }
                    onChange={(e) =>
                      updateAnswer(currentQ.id, { ...currentAns, code: e.target.value })
                    }
                    className="w-full rounded-lg border border-slate-300 bg-slate-950 p-4 font-mono text-xs text-slate-100"
                  />

                  <p className="text-xs text-slate-500">
                    Code execution is performed later by an isolated evaluation sandbox — your code
                    is saved securely upon editing and submission.
                  </p>

                  {currentQ.testCases && currentQ.testCases.length > 0 && (
                    <div className="space-y-2">
                      <h2 className="text-xs font-semibold uppercase text-slate-500">
                        Sample Test Cases
                      </h2>
                      {currentQ.testCases.map((tc, i) => (
                        <div
                          key={tc.id ?? i}
                          className="grid gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs sm:grid-cols-2"
                        >
                          <div>
                            <span className="text-slate-400">Input: </span>
                            {tc.input}
                          </div>
                          <div>
                            <span className="text-slate-400">Expected: </span>
                            {tc.expectedOutput}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-between border-t border-slate-100 pt-4">
                <button
                  type="button"
                  disabled={currentIndex === 0}
                  onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </button>
                <button
                  type="button"
                  disabled={currentIndex >= questions.length - 1}
                  onClick={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
                  className="inline-flex items-center gap-1 rounded-lg bg-navy-900 px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </main>

            <aside className="w-full shrink-0 lg:w-64">
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Questions
                </h2>
                <div className="mt-3 grid grid-cols-5 gap-2">
                  {questions.map((item, idx) => {
                    const isAnswered =
                      answers[item.questionId] &&
                      Object.keys(answers[item.questionId]).length > 0;
                    const isFlagged = Boolean(flags[item.questionId]);
                    return (
                      <button
                        key={item.questionId}
                        type="button"
                        onClick={() => setCurrentIndex(idx)}
                        className={`h-9 rounded-lg border text-xs font-semibold ${
                          idx === currentIndex
                            ? 'border-brand-600 bg-brand-600 text-white'
                            : isFlagged
                              ? 'border-amber-300 bg-amber-50 text-amber-800'
                              : isAnswered
                                ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                : 'border-slate-200 bg-slate-50 text-slate-600'
                        }`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>
              </div>
            </aside>
          </div>
        )}

        {confirmSubmit && (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          >
            <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
              <h2 className="text-lg font-bold text-navy-900">Submit assessment?</h2>
              <p className="mt-2 text-sm text-slate-600">
                Once submitted, you will not be able to modify your answers.
              </p>
              <div className="mt-6 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmSubmit(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleSubmit()}
                  className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {submitting ? 'Submitting...' : 'Confirm submit'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </ProtectedRoute>
  );
}

'use client';

import { useQuery } from '@tanstack/react-query';
import { AttemptStatus, QuestionType } from '@skillforge/shared-types';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Loader2,
  Send,
} from 'lucide-react';
import { useRouter, useParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ProtectedRoute } from '@/components/shared/protected-route';
import { SkillForgeLogo } from '@/components/ui/logo';
import { ThemeToggle } from '@/components/ui/theme-toggle';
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

export default function ExamPage() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const router = useRouter();

  const query = useQuery({
    queryKey: ['attempt-questions', attemptId],
    queryFn: () => getAttemptQuestions(attemptId),
  });

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, Record<string, unknown>>>({});
  const [flags, setFlags] = useState<Record<string, boolean>>({});
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const initializedRef = useRef(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingSaveRef = useRef<{ questionId: string; answer: Record<string, unknown> } | null>(
    null,
  );
  const versionsRef = useRef<Record<string, number>>({});
  const expiresAtRef = useRef<number | null>(null);

  useEffect(() => {
    if (!query.data || initializedRef.current) return;
    initializedRef.current = true;
    const { attempt, answers: savedAnswers } = query.data;

    if (attempt.status !== AttemptStatus.IN_PROGRESS) {
      router.replace(`/candidate/attempts/${attemptId}/submitted`);
      return;
    }

    expiresAtRef.current = Date.now() + attempt.remainingSeconds * 1000;
    setRemainingSeconds(attempt.remainingSeconds);
    const ansMap: Record<string, Record<string, unknown>> = {};
    const verMap: Record<string, number> = {};
    const flagMap: Record<string, boolean> = {};
    for (const a of savedAnswers) {
      ansMap[a.questionId] = a.answer;
      verMap[a.questionId] = a.clientVersion;
      flagMap[a.questionId] = a.isFlagged;
    }
    versionsRef.current = verMap;
    setAnswers(ansMap);
    setFlags(flagMap);
  }, [query.data, attemptId, router]);

  const hasTimeRemaining = remainingSeconds > 0;

  // Wall-clock anchored countdown prevents background-tab drift (server stays authoritative)
  useEffect(() => {
    if (!hasTimeRemaining || expiresAtRef.current === null) return;
    const id = setInterval(() => {
      if (expiresAtRef.current === null) return;
      const left = Math.max(0, Math.ceil((expiresAtRef.current - Date.now()) / 1000));
      setRemainingSeconds(left);
    }, 1000);
    return () => clearInterval(id);
  }, [hasTimeRemaining]);

  useEffect(() => {
    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, []);

  const persistAnswer = useCallback(
    async (questionId: string, answer: Record<string, unknown>) => {
      setSaveState('saving');
      try {
        const saved = await saveAttemptAnswer(
          attemptId,
          questionId,
          answer,
          versionsRef.current[questionId],
        );
        versionsRef.current = { ...versionsRef.current, [questionId]: saved.clientVersion };
        setSaveState('saved');
      } catch {
        setSaveState('error');
      }
    },
    [attemptId],
  );

  const updateAnswer = (questionId: string, nextAnswer: Record<string, unknown>) => {
    setAnswers((prev) => ({ ...prev, [questionId]: nextAnswer }));
    pendingSaveRef.current = { questionId, answer: nextAnswer };
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      pendingSaveRef.current = null;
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
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
        debounceRef.current = null;
      }
      if (pendingSaveRef.current) {
        const pending = pendingSaveRef.current;
        pendingSaveRef.current = null;
        await persistAnswer(pending.questionId, pending.answer);
      }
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
  const answeredCount = questions.filter(
    (q) => answers[q.questionId] && Object.keys(answers[q.questionId]).length > 0,
  ).length;
  const flaggedCount = questions.filter((q) => Boolean(flags[q.questionId])).length;

  return (
    <ProtectedRoute>
      {/* Distraction-free exam environment: zero ambient background animations */}
      <div className="min-h-screen bg-sf-bg text-sf-text">
        <header className="sticky top-0 z-20 border-b border-sf-border bg-sf-secondary">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3">
              <SkillForgeLogo href="" compact />
              <div className="hidden sm:block">
                <p className="text-sm font-semibold text-sf-text">SkillForge Assessment</p>
                <p className="text-[11px] text-sf-muted">
                  {answeredCount} of {questions.length} answered
                  {flaggedCount > 0 ? ` · ${flaggedCount} flagged` : ''}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 sm:gap-3">
              <span className="text-xs font-medium text-sf-muted" aria-live="polite">
                {saveState === 'saving' && (
                  <span className="inline-flex items-center gap-1.5">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Saving...
                  </span>
                )}
                {saveState === 'saved' && (
                  <span className="inline-flex items-center gap-1.5 text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Saved
                  </span>
                )}
                {saveState === 'error' && (
                  <span className="inline-flex items-center gap-1.5 text-red-400">
                    <AlertCircle className="h-3.5 w-3.5" /> Save failed
                  </span>
                )}
              </span>

              <span
                aria-label="Time remaining"
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-mono text-sm font-bold tracking-tight ${
                  remainingSeconds < 300
                    ? 'border-red-500/40 bg-red-500/15 text-red-400'
                    : 'border-sf-border-strong bg-sf-card text-sf-text'
                }`}
              >
                <Clock className="h-4 w-4" />
                {formatTimer(remainingSeconds)}
              </span>

              <ThemeToggle />

              <button
                type="button"
                onClick={() => setConfirmSubmit(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-semibold text-white transition hover:bg-emerald-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
              >
                <Send className="h-3.5 w-3.5" />
                Submit
              </button>
            </div>
          </div>
        </header>

        {query.isLoading ? (
          <div className="flex items-center justify-center p-16 text-sm text-sf-muted">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#A78BFA]" />
            Loading exam...
          </div>
        ) : !currentQ ? (
          <div className="p-16 text-center text-sm text-sf-muted">No questions available.</div>
        ) : (
          <div className="mx-auto flex max-w-[1440px] flex-col gap-6 px-4 py-6 sm:px-6 lg:flex-row lg:py-8">
            <main className="sf-card min-w-0 flex-1 space-y-6 p-6 sm:p-8">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-sf-border pb-5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-sf-muted">
                    <span className="rounded-md bg-sf-elevated px-2 py-0.5 font-mono text-sf-text">
                      Q{currentIndex + 1} / {questions.length}
                    </span>
                    <span>{currentQ.type.replace(/_/g, ' ')}</span>
                    <span>·</span>
                    <span>{current.marks} marks</span>
                  </div>
                  <h1 className="mt-2.5 text-xl font-bold tracking-tight text-sf-text sm:text-2xl">
                    {currentQ.title}
                  </h1>
                </div>
                <button
                  type="button"
                  onClick={() => void handleToggleFlag(currentQ.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
                    flags[currentQ.id]
                      ? 'border-amber-500/40 bg-amber-500/15 text-amber-400'
                      : 'border-sf-border-strong bg-sf-elevated/50 text-sf-muted hover:text-sf-text'
                  }`}
                >
                  <Flag className="h-3.5 w-3.5" />
                  {flags[currentQ.id] ? 'Flagged' : 'Mark for review'}
                </button>
              </div>

              <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-sf-text/90">
                {currentQ.description}
              </p>

              {currentQ.type === QuestionType.MCQ_SINGLE && (
                <div className="space-y-2.5">
                  {currentQ.options.map((opt) => {
                    const selected = currentAns.selectedOptionOrder === opt.order;
                    return (
                      <label
                        key={opt.order}
                        className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3.5 text-sm transition ${
                          selected
                            ? 'border-[#7C5CFF]/60 bg-[#7C5CFF]/15 text-sf-text'
                            : 'border-sf-border bg-sf-bg/50 text-sf-text hover:border-sf-border-strong hover:bg-sf-elevated/60'
                        }`}
                      >
                        <input
                          type="radio"
                          name={`q-${currentQ.id}`}
                          checked={selected}
                          onChange={() =>
                            updateAnswer(currentQ.id, { selectedOptionOrder: opt.order })
                          }
                          className="h-4 w-4 accent-[#7C5CFF]"
                        />
                        <span>{opt.text}</span>
                      </label>
                    );
                  })}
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
                        className={`flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3.5 text-sm transition ${
                          checked
                            ? 'border-[#7C5CFF]/60 bg-[#7C5CFF]/15 text-sf-text'
                            : 'border-sf-border bg-sf-bg/50 text-sf-text hover:border-sf-border-strong hover:bg-sf-elevated/60'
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
                          className="h-4 w-4 rounded accent-[#7C5CFF]"
                        />
                        <span>{opt.text}</span>
                      </label>
                    );
                  })}
                </div>
              )}

              {currentQ.type === QuestionType.TRUE_FALSE && (
                <div className="flex flex-wrap gap-3">
                  {[true, false].map((val) => {
                    const selected = currentAns.value === val;
                    return (
                      <label
                        key={String(val)}
                        className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-6 py-3.5 text-sm font-medium transition ${
                          selected
                            ? 'border-[#7C5CFF]/60 bg-[#7C5CFF]/15 text-sf-text'
                            : 'border-sf-border bg-sf-bg/50 text-sf-text hover:border-sf-border-strong hover:bg-sf-elevated/60'
                        }`}
                      >
                        <input
                          type="radio"
                          checked={selected}
                          onChange={() => updateAnswer(currentQ.id, { value: val })}
                          className="h-4 w-4 accent-[#7C5CFF]"
                        />
                        {val ? 'True' : 'False'}
                      </label>
                    );
                  })}
                </div>
              )}

              {currentQ.type === QuestionType.SHORT_ANSWER && (
                <textarea
                  rows={6}
                  value={typeof currentAns.text === 'string' ? currentAns.text : ''}
                  onChange={(e) => updateAnswer(currentQ.id, { text: e.target.value })}
                  placeholder="Type your answer here..."
                  className="w-full rounded-xl border border-sf-border-strong bg-[var(--sf-input)] px-4 py-3 text-sm text-sf-text placeholder:text-sf-subtle focus:border-[#7C5CFF] focus:outline-none focus:ring-2 focus:ring-[#7C5CFF]/25"
                />
              )}

              {currentQ.type === QuestionType.CODING && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold uppercase tracking-wider text-sf-muted">
                      Language
                    </label>
                    <select
                      value={
                        typeof currentAns.language === 'string'
                          ? currentAns.language
                          : (currentQ.codingConfig?.supportedLanguages[0] ?? 'javascript')
                      }
                      onChange={(e) =>
                        updateAnswer(currentQ.id, { ...currentAns, language: e.target.value })
                      }
                      className="rounded-lg border border-sf-border-strong bg-sf-card px-3 py-1.5 text-xs font-medium text-sf-text"
                    >
                      {(currentQ.codingConfig?.supportedLanguages ?? ['javascript']).map((lang) => (
                        <option key={lang} value={lang}>
                          {lang}
                        </option>
                      ))}
                    </select>
                  </div>

                  <textarea
                    rows={14}
                    value={
                      typeof currentAns.code === 'string'
                        ? currentAns.code
                        : (currentQ.codingConfig?.starterCode?.javascript ?? '')
                    }
                    onChange={(e) =>
                      updateAnswer(currentQ.id, { ...currentAns, code: e.target.value })
                    }
                    spellCheck={false}
                    className="w-full rounded-xl border border-sf-border-strong bg-[#05070E] p-4 font-mono text-xs leading-relaxed text-slate-100 focus:border-[#7C5CFF] focus:outline-none focus:ring-2 focus:ring-[#7C5CFF]/25"
                  />

                  <p className="text-xs text-sf-subtle">
                    Code execution is performed later by an isolated evaluation sandbox — your code
                    is saved securely upon editing and submission.
                  </p>

                  {currentQ.testCases && currentQ.testCases.length > 0 && (
                    <div className="space-y-2">
                      <h2 className="text-xs font-semibold uppercase tracking-wider text-sf-subtle">
                        Sample Test Cases
                      </h2>
                      {currentQ.testCases.map((tc, i) => (
                        <div
                          key={tc.id ?? i}
                          className="grid gap-3 rounded-xl border border-sf-border bg-sf-bg/60 p-3.5 font-mono text-xs sm:grid-cols-2"
                        >
                          <div>
                            <span className="text-sf-subtle">Input: </span>
                            <span className="text-sf-text">{tc.input}</span>
                          </div>
                          <div>
                            <span className="text-sf-subtle">Expected: </span>
                            <span className="text-emerald-400">{tc.expectedOutput}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-center justify-between border-t border-sf-border pt-5">
                <button
                  type="button"
                  disabled={currentIndex === 0}
                  onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-sf-border-strong bg-sf-card px-4 text-xs font-semibold text-sf-text transition hover:bg-sf-elevated disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </button>
                <button
                  type="button"
                  disabled={currentIndex >= questions.length - 1}
                  onClick={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
                  className="sf-accent-btn inline-flex h-10 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </main>

            <aside className="w-full shrink-0 lg:w-72">
              <div className="sf-card sticky top-20 p-5">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-sf-subtle">
                  Question Navigator
                </h2>
                <div className="mt-3.5 grid grid-cols-5 gap-2">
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
                        className={`h-9 rounded-lg border text-xs font-semibold transition ${
                          idx === currentIndex
                            ? 'border-[#7C5CFF] bg-[#7C5CFF] text-white'
                            : isFlagged
                              ? 'border-amber-500/40 bg-amber-500/15 text-amber-400'
                              : isAnswered
                                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400'
                                : 'border-sf-border bg-sf-bg/60 text-sf-muted hover:border-sf-border-strong'
                        }`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-5 space-y-2 border-t border-sf-border pt-4 text-[11px] text-sf-muted">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-sm bg-[#7C5CFF]" />
                    <span>Current question</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-sm border border-emerald-500/40 bg-emerald-500/20" />
                    <span>Answered ({answeredCount})</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-sm border border-amber-500/40 bg-amber-500/20" />
                    <span>Flagged for review ({flaggedCount})</span>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        )}

        {confirmSubmit && (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
          >
            <div className="sf-glass-strong w-full max-w-md rounded-2xl border border-sf-border-strong p-6 shadow-sf-elevated">
              <h2 className="text-lg font-bold text-sf-text">Submit assessment?</h2>
              <p className="mt-2 text-sm text-sf-muted">
                You have answered <strong className="text-sf-text">{answeredCount}</strong> of{' '}
                <strong className="text-sf-text">{questions.length}</strong> questions. Once
                submitted, you will not be able to modify your answers.
              </p>
              <div className="mt-6 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setConfirmSubmit(false)}
                  className="rounded-xl border border-sf-border-strong bg-sf-card px-4 py-2 text-sm font-medium text-sf-text hover:bg-sf-elevated"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleSubmit()}
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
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

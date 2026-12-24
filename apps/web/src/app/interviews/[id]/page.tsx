'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Loader2, Send } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { CandidateShell } from '@/components/shared/candidate-shell';
import { completeInterview, getInterview, sendInterviewMessage } from '@/services/ai';

export default function InterviewChatPage({ params }: { params: { id: string } }) {
  const { id } = params;
  const router = useRouter();
  const queryClient = useQueryClient();
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  const query = useQuery({ queryKey: ['interview', id], queryFn: () => getInterview(id) });

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    setSending(true);
    try {
      await sendInterviewMessage(id, input.trim());
      setInput('');
      await queryClient.invalidateQueries({ queryKey: ['interview', id] });
    } finally {
      setSending(false);
    }
  };

  const handleComplete = async () => {
    await completeInterview(id);
    router.push(`/interviews/${id}/feedback`);
  };

  return (
    <CandidateShell>
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="rounded bg-purple-50 px-2 py-0.5 text-[10px] font-semibold uppercase text-purple-700">
              Practice Session
            </span>
            <h1 className="mt-1 text-xl font-bold text-navy-900">
              {query.data?.title ?? 'Practice Interview'}
            </h1>
          </div>
          {query.data?.status === 'IN_PROGRESS' && (
            <button
              type="button"
              onClick={() => void handleComplete()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Complete & get feedback
            </button>
          )}
        </div>

        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          {query.isLoading && (
            <div className="flex items-center gap-2 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading conversation...
            </div>
          )}
          {(query.data?.messages ?? []).map((m) => (
            <div
              key={m.id}
              className={`rounded-lg px-4 py-3 text-sm ${
                m.role === 'CANDIDATE'
                  ? 'ml-8 bg-brand-50 text-navy-900'
                  : 'mr-8 bg-slate-100 text-slate-800'
              }`}
            >
              <p className="mb-1 text-[10px] font-semibold uppercase text-slate-500">{m.role}</p>
              <p className="whitespace-pre-wrap">{m.content}</p>
            </div>
          ))}
        </div>

        {query.data?.status === 'IN_PROGRESS' && (
          <form onSubmit={handleSend} className="flex gap-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Type your technical response..."
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm"
            />
            <button
              type="submit"
              disabled={sending}
              className="inline-flex items-center gap-1.5 rounded-lg bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              Send
            </button>
          </form>
        )}
      </div>
    </CandidateShell>
  );
}

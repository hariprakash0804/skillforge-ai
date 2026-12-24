'use client';

import { DifficultyLevel } from '@skillforge/shared-types';
import { Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { CandidateShell } from '@/components/shared/candidate-shell';
import { createInterview } from '@/services/ai';

export default function NewInterviewPage() {
  const router = useRouter();
  const [title, setTitle] = useState('System Design Practice');
  const [topic, setTopic] = useState('System Design');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>(DifficultyLevel.MEDIUM);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const session = await createInterview({ title, topic, difficulty });
      router.push(`/interviews/${session.id}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <CandidateShell>
      <div className="max-w-lg space-y-6">
        <h1 className="text-2xl font-bold text-navy-900">Start Practice Interview</h1>
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm"
        >
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            placeholder="Session title"
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
          />
          <input
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            required
            placeholder="Topic (e.g. React, PostgreSQL, System Design)"
            className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
          />
          <select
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
          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Start session
          </button>
        </form>
      </div>
    </CandidateShell>
  );
}

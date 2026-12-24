'use client';

import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CandidateShell } from '@/components/shared/candidate-shell';
import { getCandidateAnalytics } from '@/services/analytics';

export default function CandidateAnalyticsPage() {
  const query = useQuery({
    queryKey: ['candidate-analytics'],
    queryFn: getCandidateAnalytics,
  });

  return (
    <CandidateShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-navy-900">Your Performance Analytics</h1>
          <p className="mt-1 text-sm text-slate-600">
            Track your scores and improvement over time.
          </p>
        </div>

        {query.isLoading && (
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading analytics...
          </div>
        )}

        {query.data && (
          <>
            <div className="grid gap-4 sm:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs text-slate-500">Completed</p>
                <p className="mt-1 text-3xl font-bold text-navy-900">
                  {query.data.totalCompleted}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs text-slate-500">Average Score</p>
                <p className="mt-1 text-3xl font-bold text-navy-900">
                  {query.data.averageScore}%
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs text-slate-500">Best Score</p>
                <p className="mt-1 text-3xl font-bold text-emerald-600">
                  {query.data.bestScore}%
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs text-slate-500">Passed</p>
                <p className="mt-1 text-3xl font-bold text-navy-900">{query.data.passedCount}</p>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-sm font-semibold text-navy-900">Score Trend</h2>
              {query.data.trend.length === 0 ? (
                <p className="py-12 text-center text-sm text-slate-500">
                  Complete an evaluated assessment to see your score trend.
                </p>
              ) : (
                <div className="mt-4 h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={query.data.trend}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="date" fontSize={12} />
                      <YAxis domain={[0, 100]} fontSize={12} />
                      <Tooltip />
                      <Line
                        type="monotone"
                        dataKey="percentage"
                        stroke="#2563EB"
                        strokeWidth={2}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </CandidateShell>
  );
}

'use client';

import { useQuery } from '@tanstack/react-query';
import { Activity, AlertCircle, CheckCircle2, Database, Loader2 } from 'lucide-react';
import { fetchApiHealth } from '@/services/health';

export function SystemStatusCard() {
  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['api-health'],
    queryFn: fetchApiHealth,
    refetchInterval: 30_000,
  });

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-navy-900">Platform API Status</h2>
            <p className="text-xs text-slate-500">Live check against /api/v1/health</p>
          </div>
        </div>

        {isLoading && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Checking
          </span>
        )}

        {!isLoading && isError && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-xs font-medium text-red-700">
            <AlertCircle className="h-3.5 w-3.5" />
            Unreachable
          </span>
        )}

        {!isLoading && data && (
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
              data.status === 'ok'
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-amber-50 text-amber-700'
            }`}
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {data.status === 'ok' ? 'Operational' : 'Degraded'}
          </span>
        )}
      </div>

      <div className="mt-5 grid gap-3 border-t border-slate-100 pt-4 text-sm sm:grid-cols-2">
        <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3.5 py-2.5">
          <span className="text-slate-600">API Service</span>
          <span className="font-medium text-navy-900">
            {data ? `${data.service} v${data.version}` : isError ? 'Offline' : '—'}
          </span>
        </div>

        <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3.5 py-2.5">
          <span className="inline-flex items-center gap-1.5 text-slate-600">
            <Database className="h-4 w-4 text-slate-400" />
            PostgreSQL
          </span>
          <span className="font-medium capitalize text-navy-900">
            {data ? data.database.status : isError ? 'Unknown' : '—'}
          </span>
        </div>
      </div>

      {isError && (
        <p className="mt-3 text-xs text-slate-500">
          {error instanceof Error ? error.message : 'Unable to reach the backend API.'} Start the
          API with <code className="rounded bg-slate-100 px-1.5 py-0.5">npm run dev:api</code>.
        </p>
      )}
    </div>
  );
}

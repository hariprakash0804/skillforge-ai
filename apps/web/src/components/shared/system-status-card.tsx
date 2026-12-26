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
    <div className="sf-glass rounded-2xl border border-sf-border-strong p-5 shadow-sf-card">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#7C5CFF]/30 bg-[#7C5CFF]/15 text-[#A78BFA]">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-sf-text">Platform API Status</h2>
            <p className="text-xs text-sf-muted">Live check against /api/v1/health</p>
          </div>
        </div>

        {isLoading && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-sf-border bg-sf-elevated px-3 py-1 text-xs font-medium text-sf-muted">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Checking
          </span>
        )}

        {!isLoading && isError && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-red-500/30 bg-red-500/15 px-3 py-1 text-xs font-medium text-red-400">
            <AlertCircle className="h-3.5 w-3.5" />
            Unreachable
          </span>
        )}

        {!isLoading && data && (
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
              data.status === 'ok'
                ? 'border-emerald-500/30 bg-emerald-500/15 text-emerald-400'
                : 'border-amber-500/30 bg-amber-500/15 text-amber-400'
            }`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${data.status === 'ok' ? 'bg-emerald-400' : 'bg-amber-400'}`} />
            <CheckCircle2 className="h-3.5 w-3.5" />
            {data.status === 'ok' ? 'Operational' : 'Degraded'}
          </span>
        )}
      </div>

      <div className="mt-4 grid gap-3 border-t border-sf-border pt-4 text-sm sm:grid-cols-2">
        <div className="flex items-center justify-between rounded-xl border border-sf-border bg-sf-bg/50 px-3.5 py-2.5">
          <span className="text-sf-muted">API Service</span>
          <span className="font-mono text-xs font-semibold text-sf-text">
            {data ? `${data.service} v${data.version}` : isError ? 'Offline' : '—'}
          </span>
        </div>

        <div className="flex items-center justify-between rounded-xl border border-sf-border bg-sf-bg/50 px-3.5 py-2.5">
          <span className="inline-flex items-center gap-1.5 text-sf-muted">
            <Database className="h-4 w-4 text-[#38BDF8]" />
            PostgreSQL
          </span>
          <span className="font-mono text-xs font-semibold capitalize text-sf-text">
            {data ? data.database.status : isError ? 'Unknown' : '—'}
          </span>
        </div>
      </div>

      {isError && (
        <p className="mt-3 text-xs text-sf-subtle">
          {error instanceof Error ? error.message : 'Unable to reach the backend API.'} Start the
          API with <code className="rounded bg-sf-elevated px-1.5 py-0.5 text-sf-text">npm run dev:api</code>.
        </p>
      )}
    </div>
  );
}

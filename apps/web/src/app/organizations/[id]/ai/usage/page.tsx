'use client';

import { useParams } from 'next/navigation';

import { useQuery } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { OrgShell } from '@/components/shared/org-shell';
import { getOrgAiUsage } from '@/services/ai';

export default function OrgAiUsagePage() {
  const { id } = useParams<{ id: string }>();
  const query = useQuery({
    queryKey: ['org-ai-usage', id],
    queryFn: () => getOrgAiUsage(id),
  });

  return (
    <OrgShell organizationId={id}>
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-navy-900">AI Usage & Quotas</h1>
        {query.isLoading && (
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading usage metrics...
          </div>
        )}
        {query.data && (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs text-slate-500">Today&apos;s Quota</p>
                <p className="mt-1 text-3xl font-bold text-navy-900">
                  {query.data.usedToday} / {query.data.dailyLimit}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs text-slate-500">Total Requests</p>
                <p className="mt-1 text-3xl font-bold text-navy-900">
                  {query.data.totalRequests}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs text-slate-500">Total Tokens</p>
                <p className="mt-1 text-3xl font-bold text-navy-900">{query.data.totalTokens}</p>
              </div>
            </div>

            <div className="sf-card overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-sf-border bg-sf-bg/60 text-xs font-semibold uppercase tracking-wider text-sf-subtle">
                    <tr>
                      <th className="px-5 py-3.5">Feature</th>
                      <th className="px-5 py-3.5">Provider</th>
                      <th className="px-5 py-3.5">Tokens</th>
                      <th className="px-5 py-3.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sf-border">
                    {query.data.recentLogs.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-5 py-8 text-center text-sm text-sf-muted">
                          No AI usage logs recorded yet.
                        </td>
                      </tr>
                    ) : (
                      query.data.recentLogs.map((log) => (
                        <tr key={log.id} className="transition-colors hover:bg-sf-elevated/50">
                          <td className="px-5 py-3 font-medium text-sf-text">{log.feature}</td>
                          <td className="px-5 py-3 text-sf-muted">
                            {log.provider} ({log.model})
                          </td>
                          <td className="px-5 py-3 font-mono text-xs text-sf-muted">
                            {log.totalTokens}
                          </td>
                          <td className="px-5 py-3 text-xs text-sf-muted">{log.status}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </OrgShell>
  );
}

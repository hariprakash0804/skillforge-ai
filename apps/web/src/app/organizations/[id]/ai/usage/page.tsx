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

            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Feature</th>
                    <th className="px-5 py-3">Provider</th>
                    <th className="px-5 py-3">Tokens</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {query.data.recentLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="px-5 py-3 font-medium text-navy-900">{log.feature}</td>
                      <td className="px-5 py-3 text-slate-600">
                        {log.provider} ({log.model})
                      </td>
                      <td className="px-5 py-3 text-slate-600">{log.totalTokens}</td>
                      <td className="px-5 py-3 text-xs text-slate-600">{log.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </OrgShell>
  );
}

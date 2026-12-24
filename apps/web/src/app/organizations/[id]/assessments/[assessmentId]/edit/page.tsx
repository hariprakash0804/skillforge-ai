'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AssessmentBuilder } from '@/components/assessments/assessment-builder';
import { OrgShell } from '@/components/shared/org-shell';
import { getAssessment, updateAssessment, type AssessmentPayload } from '@/services/assessments';

export default function EditAssessmentPage({
  params,
}: {
  params: { id: string; assessmentId: string };
}) {
  const { id, assessmentId } = params;
  const router = useRouter();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['assessment', id, assessmentId],
    queryFn: () => getAssessment(id, assessmentId),
  });

  const handleSave = async (payload: AssessmentPayload) => {
    await updateAssessment(id, assessmentId, payload);
    await queryClient.invalidateQueries({ queryKey: ['assessment', id, assessmentId] });
    await queryClient.invalidateQueries({ queryKey: ['assessments', id] });
    router.push(`/organizations/${id}/assessments/${assessmentId}`);
  };

  return (
    <OrgShell organizationId={id}>
      <div className="space-y-6">
        <Link
          href={`/organizations/${id}/assessments/${assessmentId}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-navy-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Assessment
        </Link>
        <h1 className="text-2xl font-bold text-navy-900">Edit Assessment</h1>
        {query.isLoading && (
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading assessment...
          </div>
        )}
        {query.data && (
          <AssessmentBuilder
            organizationId={id}
            initial={query.data}
            onSave={handleSave}
            saveLabel="Save changes"
          />
        )}
      </div>
    </OrgShell>
  );
}

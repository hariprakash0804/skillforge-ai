'use client';

import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AssessmentBuilder } from '@/components/assessments/assessment-builder';
import { OrgShell } from '@/components/shared/org-shell';
import { createAssessment, type AssessmentPayload } from '@/services/assessments';

export default function NewAssessmentPage({ params }: { params: { id: string } }) {
  const { id } = params;
  const router = useRouter();
  const queryClient = useQueryClient();

  const handleSave = async (payload: AssessmentPayload) => {
    const created = await createAssessment(id, payload);
    await queryClient.invalidateQueries({ queryKey: ['assessments', id] });
    router.push(`/organizations/${id}/assessments/${created.id}`);
  };

  return (
    <OrgShell organizationId={id}>
      <div className="space-y-6">
        <Link
          href={`/organizations/${id}/assessments`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-navy-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Assessments
        </Link>
        <h1 className="text-2xl font-bold text-navy-900">Create Assessment</h1>
        <AssessmentBuilder
          organizationId={id}
          onSave={handleSave}
          saveLabel="Save draft assessment"
        />
      </div>
    </OrgShell>
  );
}

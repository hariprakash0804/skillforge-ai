'use client';

import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { QuestionEditor } from '@/components/questions/question-editor';
import { OrgShell } from '@/components/shared/org-shell';
import { createQuestion, type QuestionPayload } from '@/services/assessments';

export default function NewQuestionPage({ params }: { params: { id: string } }) {
  const { id } = params;
  const router = useRouter();
  const queryClient = useQueryClient();

  const handleCreate = async (payload: QuestionPayload) => {
    await createQuestion(id, payload);
    await queryClient.invalidateQueries({ queryKey: ['questions', id] });
    router.push(`/organizations/${id}/questions`);
  };

  return (
    <OrgShell organizationId={id}>
      <div className="space-y-6">
        <Link
          href={`/organizations/${id}/questions`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-navy-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Question Bank
        </Link>
        <h1 className="text-2xl font-bold text-navy-900">Create Question</h1>
        <QuestionEditor onSubmit={handleCreate} submitLabel="Create question" />
      </div>
    </OrgShell>
  );
}

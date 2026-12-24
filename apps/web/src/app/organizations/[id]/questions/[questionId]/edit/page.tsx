'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { QuestionEditor } from '@/components/questions/question-editor';
import { OrgShell } from '@/components/shared/org-shell';
import { getQuestion, updateQuestion, type QuestionPayload } from '@/services/assessments';

export default function EditQuestionPage({
  params,
}: {
  params: { id: string; questionId: string };
}) {
  const { id, questionId } = params;
  const router = useRouter();
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['question', id, questionId],
    queryFn: () => getQuestion(id, questionId),
  });

  const handleUpdate = async (payload: QuestionPayload) => {
    await updateQuestion(id, questionId, payload);
    await queryClient.invalidateQueries({ queryKey: ['questions', id] });
    await queryClient.invalidateQueries({ queryKey: ['question', id, questionId] });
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
        <h1 className="text-2xl font-bold text-navy-900">Edit Question</h1>
        {query.isLoading && (
          <div className="flex items-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading question...
          </div>
        )}
        {query.data && (
          <QuestionEditor
            initial={query.data}
            onSubmit={handleUpdate}
            submitLabel="Save changes"
          />
        )}
      </div>
    </OrgShell>
  );
}

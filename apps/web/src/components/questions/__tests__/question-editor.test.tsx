import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QuestionType } from '@skillforge/shared-types';
import { describe, expect, it, vi } from 'vitest';
import { QuestionEditor } from '../question-editor';

describe('QuestionEditor', () => {
  it('validates MCQ_SINGLE requires at least 2 filled options', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);

    render(<QuestionEditor onSubmit={onSubmit} submitLabel="Create question" />);

    await user.type(screen.getByLabelText('Question title'), 'Binary Search');
    await user.type(screen.getByLabelText(/Prompt \/ Description/i), 'What is the complexity?');
    await user.type(screen.getByLabelText('Category'), 'Algorithms');

    await user.click(screen.getByRole('button', { name: 'Create question' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/at least 2 options/i);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('submits valid MCQ_SINGLE question payload', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);

    render(<QuestionEditor onSubmit={onSubmit} submitLabel="Create question" />);

    await user.type(screen.getByLabelText('Question title'), 'Binary Search');
    await user.type(screen.getByLabelText(/Prompt \/ Description/i), 'Time complexity?');
    await user.type(screen.getByLabelText('Category'), 'Algorithms');
    await user.type(screen.getByPlaceholderText('Option 1'), 'O(log n)');
    await user.type(screen.getByPlaceholderText('Option 2'), 'O(n)');

    await user.click(screen.getByRole('button', { name: 'Create question' }));

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Binary Search',
          type: QuestionType.MCQ_SINGLE,
          category: 'Algorithms',
          answerKey: { correctOptionOrder: 0 },
        }),
      );
    });
  });

  it('switches to CODING mode and renders test case inputs', async () => {
    const user = userEvent.setup();
    render(<QuestionEditor onSubmit={vi.fn()} submitLabel="Save" />);

    await user.selectOptions(screen.getByLabelText('Type'), QuestionType.CODING);

    expect(screen.getByText(/Coding Configuration & Test Cases/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Input')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Expected output')).toBeInTheDocument();
  });
});

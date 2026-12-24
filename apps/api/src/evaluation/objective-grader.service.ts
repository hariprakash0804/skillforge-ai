import { Injectable } from '@nestjs/common';
import { EvaluationStatus, QuestionType } from '@prisma/client';

export interface GradeResult {
  status: EvaluationStatus;
  obtainedMarks: number;
  maximumMarks: number;
  feedback: string;
  isAiGenerated: boolean;
  needsHumanReview: boolean;
}

export interface ObjectiveGradeOptions {
  allowPartialCredit?: boolean;
}

@Injectable()
export class ObjectiveGrader {
  grade(
    type: QuestionType,
    answerKey: Record<string, unknown> | null,
    candidateAnswer: Record<string, unknown> | null,
    maxMarks: number,
    negativeMarks = 0,
    options: ObjectiveGradeOptions = {},
  ): GradeResult {
    if (!candidateAnswer || Object.keys(candidateAnswer).length === 0) {
      return {
        status: EvaluationStatus.COMPLETED,
        obtainedMarks: 0,
        maximumMarks: maxMarks,
        feedback: 'No answer submitted.',
        isAiGenerated: false,
        needsHumanReview: false,
      };
    }

    switch (type) {
      case QuestionType.MCQ_SINGLE:
        return this.gradeMcqSingle(answerKey, candidateAnswer, maxMarks, negativeMarks);
      case QuestionType.MCQ_MULTIPLE:
        return this.gradeMcqMultiple(
          answerKey,
          candidateAnswer,
          maxMarks,
          negativeMarks,
          Boolean(options.allowPartialCredit ?? answerKey?.allowPartialCredit),
        );
      case QuestionType.TRUE_FALSE:
        return this.gradeTrueFalse(answerKey, candidateAnswer, maxMarks, negativeMarks);
      case QuestionType.SHORT_ANSWER:
        return this.gradeShortAnswer(answerKey, candidateAnswer, maxMarks);
      default:
        return {
          status: EvaluationStatus.NEEDS_REVIEW,
          obtainedMarks: 0,
          maximumMarks: maxMarks,
          feedback: 'Unsupported question type for deterministic grading.',
          isAiGenerated: false,
          needsHumanReview: true,
        };
    }
  }

  normalizeText(input: string): string {
    return input.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
  }

  private gradeMcqSingle(
    answerKey: Record<string, unknown> | null,
    candidateAnswer: Record<string, unknown>,
    maxMarks: number,
    negativeMarks: number,
  ): GradeResult {
    const correct = answerKey?.correctOptionOrder;
    const selected = candidateAnswer.selectedOptionOrder;

    if (typeof correct !== 'number') {
      return {
        status: EvaluationStatus.NEEDS_REVIEW,
        obtainedMarks: 0,
        maximumMarks: maxMarks,
        feedback: 'Answer key is missing; flagged for manual review.',
        isAiGenerated: false,
        needsHumanReview: true,
      };
    }

    if (typeof selected === 'number' && selected === correct) {
      return {
        status: EvaluationStatus.COMPLETED,
        obtainedMarks: maxMarks,
        maximumMarks: maxMarks,
        feedback: 'Correct answer.',
        isAiGenerated: false,
        needsHumanReview: false,
      };
    }

    return {
      status: EvaluationStatus.COMPLETED,
      obtainedMarks: negativeMarks > 0 ? -Math.abs(negativeMarks) : 0,
      maximumMarks: maxMarks,
      feedback: 'Incorrect answer.',
      isAiGenerated: false,
      needsHumanReview: false,
    };
  }

  private gradeMcqMultiple(
    answerKey: Record<string, unknown> | null,
    candidateAnswer: Record<string, unknown>,
    maxMarks: number,
    negativeMarks: number,
    allowPartialCredit: boolean,
  ): GradeResult {
    const correctArr = Array.isArray(answerKey?.correctOptionOrders)
      ? Array.from(new Set(answerKey.correctOptionOrders.filter((v): v is number => typeof v === 'number')))
      : [];
    const selectedArr = Array.isArray(candidateAnswer.selectedOptionOrders)
      ? Array.from(
          new Set(candidateAnswer.selectedOptionOrders.filter((v): v is number => typeof v === 'number')),
        )
      : [];

    if (correctArr.length === 0) {
      return {
        status: EvaluationStatus.NEEDS_REVIEW,
        obtainedMarks: 0,
        maximumMarks: maxMarks,
        feedback: 'Answer key is missing; flagged for manual review.',
        isAiGenerated: false,
        needsHumanReview: true,
      };
    }

    const correctSet = new Set(correctArr);
    const matching = selectedArr.filter((v) => correctSet.has(v)).length;
    const wrong = selectedArr.filter((v) => !correctSet.has(v)).length;

    if (matching === correctSet.size && wrong === 0) {
      return {
        status: EvaluationStatus.COMPLETED,
        obtainedMarks: maxMarks,
        maximumMarks: maxMarks,
        feedback: 'All correct options selected.',
        isAiGenerated: false,
        needsHumanReview: false,
      };
    }

    if (allowPartialCredit && matching > 0) {
      const ratio = Math.max(0, (matching - wrong) / correctSet.size);
      const obtained = Number((ratio * maxMarks).toFixed(2));
      return {
        status: EvaluationStatus.COMPLETED,
        obtainedMarks: obtained,
        maximumMarks: maxMarks,
        feedback: `Partial credit awarded (${matching}/${correctSet.size} correct options matched).`,
        isAiGenerated: false,
        needsHumanReview: false,
      };
    }

    return {
      status: EvaluationStatus.COMPLETED,
      obtainedMarks: negativeMarks > 0 ? -Math.abs(negativeMarks) : 0,
      maximumMarks: maxMarks,
      feedback: 'Incorrect selection.',
      isAiGenerated: false,
      needsHumanReview: false,
    };
  }

  private gradeTrueFalse(
    answerKey: Record<string, unknown> | null,
    candidateAnswer: Record<string, unknown>,
    maxMarks: number,
    negativeMarks: number,
  ): GradeResult {
    const correct = answerKey?.correctAnswer;
    const selected = candidateAnswer.value;

    if (typeof correct !== 'boolean') {
      return {
        status: EvaluationStatus.NEEDS_REVIEW,
        obtainedMarks: 0,
        maximumMarks: maxMarks,
        feedback: 'Answer key is missing; flagged for manual review.',
        isAiGenerated: false,
        needsHumanReview: true,
      };
    }

    if (typeof selected === 'boolean' && selected === correct) {
      return {
        status: EvaluationStatus.COMPLETED,
        obtainedMarks: maxMarks,
        maximumMarks: maxMarks,
        feedback: 'Correct answer.',
        isAiGenerated: false,
        needsHumanReview: false,
      };
    }

    return {
      status: EvaluationStatus.COMPLETED,
      obtainedMarks: negativeMarks > 0 ? -Math.abs(negativeMarks) : 0,
      maximumMarks: maxMarks,
      feedback: 'Incorrect answer.',
      isAiGenerated: false,
      needsHumanReview: false,
    };
  }

  private gradeShortAnswer(
    answerKey: Record<string, unknown> | null,
    candidateAnswer: Record<string, unknown>,
    maxMarks: number,
  ): GradeResult {
    const text = typeof candidateAnswer.text === 'string' ? candidateAnswer.text : '';
    const normalized = this.normalizeText(text);
    const expectedRaw =
      typeof answerKey?.expectedAnswer === 'string' ? answerKey.expectedAnswer : '';
    const alternatives = Array.isArray(answerKey?.acceptedAlternatives)
      ? answerKey.acceptedAlternatives.filter((v): v is string => typeof v === 'string')
      : [];

    const candidates = [expectedRaw, ...alternatives]
      .filter((s) => s.trim().length > 0)
      .map((s) => this.normalizeText(s));

    if (candidates.length === 0) {
      return {
        status: EvaluationStatus.NEEDS_REVIEW,
        obtainedMarks: 0,
        maximumMarks: maxMarks,
        feedback: 'No deterministic reference answer configured; manual or AI review required.',
        isAiGenerated: false,
        needsHumanReview: true,
      };
    }

    if (candidates.includes(normalized)) {
      return {
        status: EvaluationStatus.COMPLETED,
        obtainedMarks: maxMarks,
        maximumMarks: maxMarks,
        feedback: 'Answer matched accepted reference.',
        isAiGenerated: false,
        needsHumanReview: false,
      };
    }

    // No exact deterministic match -> caller may run AI-assisted rubric evaluation
    return {
      status: EvaluationStatus.NEEDS_REVIEW,
      obtainedMarks: 0,
      maximumMarks: maxMarks,
      feedback: 'Did not match exact expected answer; eligible for AI-assisted or manual review.',
      isAiGenerated: false,
      needsHumanReview: true,
    };
  }
}

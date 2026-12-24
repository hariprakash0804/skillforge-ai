import { Injectable } from '@nestjs/common';

export interface ScoreItem {
  obtainedMarks: number;
  maximumMarks: number;
}

export interface AggregatedScore {
  totalMarks: number;
  obtainedMarks: number;
  percentage: number;
  passed: boolean;
}

@Injectable()
export class ScoreAggregator {
  aggregate(items: ScoreItem[], passingMarks: number): AggregatedScore {
    const totalMarks = Number(
      items.reduce((sum, item) => sum + item.maximumMarks, 0).toFixed(2),
    );
    const rawObtained = items.reduce((sum, item) => sum + item.obtainedMarks, 0);
    // Floor overall score at 0 (individual negative marking still reduces total)
    const obtainedMarks = Number(Math.max(0, rawObtained).toFixed(2));
    const percentage =
      totalMarks > 0 ? Number(((obtainedMarks / totalMarks) * 100).toFixed(2)) : 0;

    return {
      totalMarks,
      obtainedMarks,
      percentage,
      passed: obtainedMarks >= passingMarks,
    };
  }
}

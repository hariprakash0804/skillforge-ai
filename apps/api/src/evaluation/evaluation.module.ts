import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { OrganizationsModule } from '../organizations/organizations.module';
import { AiAnswerEvaluator } from './ai-answer-evaluator.service';
import { CodingEvaluationService } from './coding-evaluation.service';
import { EvaluationController } from './evaluation.controller';
import { EvaluationService } from './evaluation.service';
import { EvaluationWorker } from './evaluation-worker.service';
import { ObjectiveGrader } from './objective-grader.service';
import { ScoreAggregator } from './score-aggregator.service';

@Module({
  imports: [AuthModule, OrganizationsModule],
  controllers: [EvaluationController],
  providers: [
    EvaluationService,
    EvaluationWorker,
    ObjectiveGrader,
    CodingEvaluationService,
    AiAnswerEvaluator,
    ScoreAggregator,
  ],
  exports: [EvaluationService, ObjectiveGrader, ScoreAggregator],
})
export class EvaluationModule {}

import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AdminQuestionsController } from './admin-questions.controller';
import { AdminExamsController } from './admin-exams.controller';
import { ExamsController } from './exams.controller';
import { QuestionsService } from './questions.service';
import { ExamsService } from './exams.service';
import { AttemptsService, EXAM_CLOCK } from './attempts.service';
import { GradingService } from './grading.service';
import { ExamsRepository } from './exams.repository';
import {
  ExamSubmissionHost,
  ExamSubmissionProcessor,
} from '../../queues/exam-submission.processor';

@Module({
  imports: [AuthModule],
  controllers: [AdminQuestionsController, AdminExamsController, ExamsController],
  providers: [
    ExamsRepository,
    QuestionsService,
    ExamsService,
    AttemptsService,
    { provide: EXAM_CLOCK, useValue: () => new Date() },
    GradingService,
    ExamSubmissionProcessor,
    ExamSubmissionHost,
  ],
  exports: [ExamsService, AttemptsService],
})
export class ExamsModule {}

import { NestFactory } from '@nestjs/core';

import { AppModule } from './app.module';
import { PinoLogger } from './core/logging/logging.module';
import { ExamSubmissionHost } from './queues/exam-submission.processor';

export async function bootstrapWorker() {
  // Worker-only queue hosts are activated by this flag before AppModule is instantiated.
  process.env.WORKER_PROCESS = '1';
  const context = await NestFactory.createApplicationContext(AppModule, { bufferLogs: true });
  context.useLogger(context.get(PinoLogger));
  context.get(ExamSubmissionHost);
  return context;
}

if (require.main === module) {
  void bootstrapWorker();
}

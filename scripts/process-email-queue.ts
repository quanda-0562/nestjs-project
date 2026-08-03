import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../src/app.module';
import { EmailQueueProcessor } from '../src/notifications/email-queue.processor';

const processEmailQueue = async (): Promise<void> => {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['log', 'error', 'warn'],
  });

  try {
    const processor = app.get(EmailQueueProcessor);
    const processedCount = await processor.processDueJobsOnce();

    console.log(`Processed ${processedCount} email job(s).`);
  } finally {
    await app.close();
  }
};

void processEmailQueue().catch((error) => {
  console.error('Email queue processing failed:', error);
  process.exit(1);
});

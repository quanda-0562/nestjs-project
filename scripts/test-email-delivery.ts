import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { getRepositoryToken } from '@nestjs/typeorm';
import { AppModule } from '../src/app.module';
import {
  EmailAggregateType,
  EmailJobEntity,
  EmailTemplateKey,
} from '../src/database/entities';
import { EmailTemplateRendererService } from '../src/notifications/email-template-renderer.service';
import { EmailQueueProcessor } from '../src/notifications/email-queue.processor';

const resolveRecipientEmail = (): string => {
  const recipientEmail =
    process.env.TEST_EMAIL_RECIPIENT ??
    process.env.SMTP_USER ??
    process.env.EMAIL_FROM;

  if (!recipientEmail) {
    throw new Error(
      'TEST_EMAIL_RECIPIENT, SMTP_USER, or EMAIL_FROM must be set before running email:test',
    );
  }

  return recipientEmail;
};

const queueAndProcessTestEmail = async (): Promise<void> => {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['log', 'error', 'warn'],
  });

  try {
    const emailJobRepository = app.get<{
      save: (job: EmailJobEntity) => Promise<EmailJobEntity>;
      create: (payload: Partial<EmailJobEntity>) => EmailJobEntity;
      findOneByOrFail: (where: Partial<EmailJobEntity>) => Promise<EmailJobEntity>;
    }>(getRepositoryToken(EmailJobEntity));
    const processor = app.get(EmailQueueProcessor);
    const templateRenderer = app.get(EmailTemplateRendererService);
    const recipientEmail = resolveRecipientEmail();
    const subject = 'Test giao dien email moi - NestJS Shop';
    const orderPayload = {
      order_id: 999001,
      phone_number: '0987654321',
      shipping_address: 'Công ty TNHH Sun Asterisk Việt Nam, Tầng 13 Keangnam Landmark 72, Yên Hoà, Hà Nội',
      payment_method: 'COD',
      total_amount: 17490000,
      created_at: new Date().toISOString(),
      items: [
        {
          name: 'Tai nghe Sony WH-1000XM5',
          quantity: 1,
          price: 7490000,
          item_total: 7490000,
        },
        {
          name: 'Bàn phím cơ Keychron K8 Pro',
          quantity: 1,
          price: 10000000,
          item_total: 10000000,
        },
      ],
    };
    const queuedJob = await emailJobRepository.save(
      emailJobRepository.create({
        aggregateType: EmailAggregateType.SYSTEM,
        aggregateId: null,
        recipientEmail,
        templateKey: EmailTemplateKey.ORDER_CREATED,
        payload: {
          subject,
          html: templateRenderer.render(EmailTemplateKey.ORDER_CREATED, {
            subject,
            brand_name: 'NestJS Shop',
            recipient_email: recipientEmail,
            support_email: 'support@nestjs-shop.local',
            order: orderPayload,
          }),
          order: orderPayload,
          test_mode: true,
        },
        scheduledAt: new Date(),
      }),
    );

    const processedCount = await processor.processDueJobsOnce();
    const processedJob = await emailJobRepository.findOneByOrFail({
      id: queuedJob.id,
    });

    console.log(`Queued test email job ${queuedJob.id} for ${recipientEmail}.`);
    console.log(`Processed ${processedCount} email job(s).`);
    console.log(`Final status: ${processedJob.status}`);

    if (processedJob.lastError) {
      console.log(`Last error: ${processedJob.lastError}`);
    }
  } finally {
    await app.close();
  }
};

void queueAndProcessTestEmail().catch((error) => {
  console.error('SMTP test email failed:', error);
  process.exit(1);
});

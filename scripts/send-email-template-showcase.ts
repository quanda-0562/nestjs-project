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

type EmailJobRepository = {
  save: (jobs: EmailJobEntity[]) => Promise<EmailJobEntity[]>;
  create: (payload: Partial<EmailJobEntity>) => EmailJobEntity;
  findOneByOrFail: (where: Partial<EmailJobEntity>) => Promise<EmailJobEntity>;
};

const resolveRecipientEmail = (): string => {
  const recipientEmail =
    process.env.TEST_EMAIL_RECIPIENT ??
    process.env.SMTP_USER ??
    process.env.EMAIL_FROM;

  if (!recipientEmail) {
    throw new Error(
      'TEST_EMAIL_RECIPIENT, SMTP_USER, or EMAIL_FROM must be set before running this script',
    );
  }

  return recipientEmail;
};

const buildOrderPayload = (orderId: number, createdAt: string) => ({
  order_id: orderId,
  phone_number: '0987654321',
  shipping_address:
    'Công ty TNHH Sun Asterisk Việt Nam, Tầng 13 Keangnam Landmark 72, Yên Hoà, Hà Nội',
  payment_method: 'COD',
  total_amount: 17490000,
  created_at: createdAt,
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
});

const sendTemplateShowcase = async (): Promise<void> => {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['log', 'error', 'warn'],
  });

  try {
    const emailJobRepository = app.get<EmailJobRepository>(
      getRepositoryToken(EmailJobEntity),
    );
    const processor = app.get(EmailQueueProcessor);
    const templateRenderer = app.get(EmailTemplateRendererService);
    const recipientEmail = resolveRecipientEmail();
    const supportEmail = process.env.EMAIL_SUPPORT_EMAIL ?? process.env.EMAIL_FROM ?? recipientEmail;
    const brandName = process.env.EMAIL_BRAND_NAME ?? 'NestJS Shop';
    const now = new Date().toISOString();

    const createdOrderPayload = buildOrderPayload(900001, now);
    const processingOrderPayload = buildOrderPayload(900002, now);
    const rejectedOrderPayload = buildOrderPayload(900003, now);
    const reportSummary = {
      total_revenue: 55470000,
      delivered_orders: 12,
      cancelled_orders: 2,
      rejected_orders: 1,
      queued_email_count: 1,
    };

    const queuedJobs = await emailJobRepository.save([
      emailJobRepository.create({
        aggregateType: EmailAggregateType.SYSTEM,
        aggregateId: null,
        recipientEmail,
        templateKey: EmailTemplateKey.ORDER_CREATED,
        payload: {
          subject: '[Template 1/4] Xác nhận đơn hàng - NestJS Shop',
          html: templateRenderer.render(EmailTemplateKey.ORDER_CREATED, {
            subject: '[Template 1/4] Xác nhận đơn hàng - NestJS Shop',
            brand_name: brandName,
            recipient_email: recipientEmail,
            support_email: supportEmail,
            order: createdOrderPayload,
          }),
          order: createdOrderPayload,
          showcase: true,
        },
        scheduledAt: new Date(),
      }),
      emailJobRepository.create({
        aggregateType: EmailAggregateType.SYSTEM,
        aggregateId: null,
        recipientEmail,
        templateKey: EmailTemplateKey.ORDER_PROCESSING,
        payload: {
          subject: '[Template 2/4] Đơn hàng đã được xác nhận - NestJS Shop',
          html: templateRenderer.render(EmailTemplateKey.ORDER_PROCESSING, {
            subject: '[Template 2/4] Đơn hàng đã được xác nhận - NestJS Shop',
            brand_name: brandName,
            recipient_email: recipientEmail,
            support_email: supportEmail,
            status_label: 'Đã xác nhận',
            order: processingOrderPayload,
          }),
          order: processingOrderPayload,
          showcase: true,
        },
        scheduledAt: new Date(),
      }),
      emailJobRepository.create({
        aggregateType: EmailAggregateType.SYSTEM,
        aggregateId: null,
        recipientEmail,
        templateKey: EmailTemplateKey.ORDER_REJECTED,
        payload: {
          subject: '[Template 3/4] Đơn hàng bị từ chối - NestJS Shop',
          html: templateRenderer.render(EmailTemplateKey.ORDER_REJECTED, {
            subject: '[Template 3/4] Đơn hàng bị từ chối - NestJS Shop',
            brand_name: brandName,
            recipient_email: recipientEmail,
            support_email: supportEmail,
            status_label: 'Đã từ chối',
            reject_reason: 'Một sản phẩm trong đơn tạm thời hết hàng',
            order: rejectedOrderPayload,
          }),
          order: rejectedOrderPayload,
          reject_reason: 'Một sản phẩm trong đơn tạm thời hết hàng',
          showcase: true,
        },
        scheduledAt: new Date(),
      }),
      emailJobRepository.create({
        aggregateType: EmailAggregateType.SYSTEM,
        aggregateId: null,
        recipientEmail,
        templateKey: EmailTemplateKey.DAILY_REVENUE_REPORT,
        payload: {
          subject: '[Template 4/4] Báo cáo doanh thu ngày 2026-08-03 - NestJS Shop',
          html: templateRenderer.render(EmailTemplateKey.DAILY_REVENUE_REPORT, {
            subject: '[Template 4/4] Báo cáo doanh thu ngày 2026-08-03 - NestJS Shop',
            brand_name: brandName,
            support_email: supportEmail,
            report_date: '2026-08-03',
            summary: reportSummary,
          }),
          report_date: '2026-08-03',
          summary: reportSummary,
          showcase: true,
        },
        scheduledAt: new Date(),
      }),
    ]);

    const processedCount = await processor.processDueJobsOnce();

    console.log(`Queued ${queuedJobs.length} template showcase email job(s) for ${recipientEmail}.`);
    console.log(`Processed ${processedCount} email job(s).`);

    for (const job of queuedJobs) {
      const processedJob = await emailJobRepository.findOneByOrFail({
        id: job.id,
      });

      console.log(
        `Job ${processedJob.id} (${processedJob.templateKey}) final status: ${processedJob.status}`,
      );

      if (processedJob.lastError) {
        console.log(`Last error for job ${processedJob.id}: ${processedJob.lastError}`);
      }
    }
  } finally {
    await app.close();
  }
};

void sendTemplateShowcase().catch((error) => {
  console.error('Sending template showcase emails failed:', error);
  process.exit(1);
});

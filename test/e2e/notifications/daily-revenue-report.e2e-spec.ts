import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import { AppModule } from '../../../src/app.module';
import {
  EmailJobEntity,
  EmailTemplateKey,
  OrderEntity,
  OrderPaymentMethod,
  OrderStatus,
  ScheduledJobKey,
  ScheduledJobLogEntity,
} from '../../../src/database/entities';
import { I18nMiddleware } from '../../../src/i18n/i18n.middleware';
import { DailyRevenueReportScheduler } from '../../../src/notifications/daily-revenue-report.scheduler';
import {
  destroyE2eDataSource,
  initializeE2eDataSource,
  resetE2eDatabase,
  resetE2eUploadsDirectory,
  seedAdminUserFixture,
  seedAuthUserFixture,
} from '../support/e2e-database';

describe('Daily revenue report scheduler (e2e)', () => {
  let app: INestApplication;
  let appDataSource: DataSource;
  let scheduler: DailyRevenueReportScheduler;

  beforeAll(async () => {
    await initializeE2eDataSource();
    await resetE2eDatabase();
    resetE2eUploadsDirectory();

    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.use((req, res, next) => new I18nMiddleware().use(req, res, next));

    await app.init();
    appDataSource = app.get(DataSource);
    scheduler = app.get(DailyRevenueReportScheduler);
  });

  beforeEach(async () => {
    await resetE2eDatabase();
    resetE2eUploadsDirectory();
    await seedAuthUserFixture();
    await seedAdminUserFixture();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }

    await destroyE2eDataSource();
  });

  it('queues a daily revenue report email for admin users and stores a success log', async () => {
    await seedOrder(appDataSource, {
      userId: 1,
      status: OrderStatus.DELIVERED,
      totalAmount: '15000000.00',
      updatedAt: new Date('2026-08-02T10:00:00.000Z'),
    });
    await seedOrder(appDataSource, {
      userId: 1,
      status: OrderStatus.REJECTED,
      totalAmount: '7500000.00',
      updatedAt: new Date('2026-08-02T15:00:00.000Z'),
    });

    await scheduler.runDailyRevenueReportForDate('2026-08-02');

    const emailJobs = await appDataSource.getRepository(EmailJobEntity).find({
      order: {
        createdAt: 'ASC',
      },
    });
    const jobLog = await appDataSource.getRepository(ScheduledJobLogEntity).findOneByOrFail({
      jobKey: ScheduledJobKey.DAILY_REVENUE_REPORT,
      reportDate: '2026-08-02',
    });

    expect(emailJobs).toHaveLength(1);
    expect(emailJobs[0]).toMatchObject({
      recipientEmail: 'admin@example.com',
      templateKey: EmailTemplateKey.DAILY_REVENUE_REPORT,
    });
    expect(emailJobs[0].payload).toMatchObject({
      report_date: '2026-08-02',
      summary: {
        total_revenue: 15000000,
        delivered_orders: 1,
        cancelled_orders: 0,
        rejected_orders: 1,
      },
    });
    expect(jobLog.status).toBe('success');
    expect(jobLog.summary).toMatchObject({
      total_revenue: 15000000,
      delivered_orders: 1,
      queued_email_count: 1,
    });
  });
});

const seedOrder = async (
  dataSource: DataSource,
  payload: {
    userId: number;
    status: OrderStatus;
    totalAmount: string;
    updatedAt: Date;
  },
): Promise<void> => {
  const orderRepository = dataSource.getRepository(OrderEntity);

  const order = await orderRepository.save(
    orderRepository.create({
      userId: payload.userId,
      shippingAddress: '123 Test Street',
      phoneNumber: '0987654321',
      paymentMethod: OrderPaymentMethod.COD,
      totalAmount: payload.totalAmount,
      status: payload.status,
    }),
  );

  await orderRepository.update(
    {
      id: order.id,
    },
    {
      updatedAt: payload.updatedAt,
    },
  );
};

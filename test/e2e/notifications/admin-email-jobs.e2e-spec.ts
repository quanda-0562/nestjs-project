import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../../../src/app.module';
import { createAppValidationPipe } from '../../../src/common/pipes/app-validation.pipe';
import {
  EmailAggregateType,
  EmailJobEntity,
  EmailJobStatus,
  EmailTemplateKey,
  ProductEntity,
} from '../../../src/database/entities';
import { I18nMiddleware } from '../../../src/i18n/i18n.middleware';
import {
  destroyE2eDataSource,
  initializeE2eDataSource,
  resetE2eDatabase,
  resetE2eUploadsDirectory,
  seedAdminUserFixture,
  seedAuthUserFixture,
  seedProductFixture,
} from '../support/e2e-database';

describe('Admin Email Jobs APIs (e2e)', () => {
  let app: INestApplication;
  let appDataSource: DataSource;

  beforeAll(async () => {
    await initializeE2eDataSource();
    await resetE2eDatabase();
    resetE2eUploadsDirectory();

    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.use((req, res, next) => new I18nMiddleware().use(req, res, next));
    app.useGlobalPipes(createAppValidationPipe());

    await app.init();
    appDataSource = app.get(DataSource);
  });

  beforeEach(async () => {
    await resetE2eDatabase();
    resetE2eUploadsDirectory();
    await seedAuthUserFixture();
    await seedAdminUserFixture();
    await seedProductFixture();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }

    await destroyE2eDataSource();
  });

  it('lists email jobs for admin with filters', async () => {
    await createOrderAsUser(app, appDataSource);
    const adminToken = await login(app, 'admin@example.com');

    const response = await request(app.getHttpServer())
      .get('/api/admin/email-jobs?page=1&limit=10&status=pending&template_key=order_created')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0]).toMatchObject({
      id: expect.any(Number),
      aggregate_type: 'order',
      recipient_email: 'existing-user@example.com',
      template_key: 'order_created',
      status: 'pending',
      retry_count: 0,
    });
    expect(response.body.meta).toEqual({
      current_page: 1,
      total_pages: 1,
    });
  });

  it('gets email job detail by id for admin', async () => {
    const orderId = await createOrderAsUser(app, appDataSource);
    const emailJob = await appDataSource.getRepository(EmailJobEntity).findOneByOrFail({
      aggregateId: String(orderId),
    });
    const adminToken = await login(app, 'admin@example.com');

    const response = await request(app.getHttpServer())
      .get(`/api/admin/email-jobs/${emailJob.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(response.body).toMatchObject({
      id: Number(emailJob.id),
      aggregate_type: 'order',
      aggregate_id: orderId,
      recipient_email: 'existing-user@example.com',
      template_key: 'order_created',
      status: 'pending',
      retry_count: 0,
      last_error: null,
    });
    expect(response.body.payload).toMatchObject({
      subject: expect.any(String),
      order: {
        order_id: orderId,
      },
    });
  });

  it('retries a failed email job', async () => {
    const failedJob = await seedFailedEmailJob(appDataSource);
    const adminToken = await login(app, 'admin@example.com');

    const response = await request(app.getHttpServer())
      .post(`/api/admin/email-jobs/${failedJob.id}/retry`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(response.body).toEqual({
      message: 'Email job queued for retry successfully',
      data: {
        id: Number(failedJob.id),
        status: 'pending',
        retry_count: 0,
        scheduled_at: expect.any(String),
      },
    });

    const updatedJob = await appDataSource.getRepository(EmailJobEntity).findOneByOrFail({
      id: failedJob.id,
    });
    expect(updatedJob.status).toBe(EmailJobStatus.PENDING);
    expect(updatedJob.retryCount).toBe(0);
    expect(updatedJob.lastError).toBeNull();
    expect(updatedJob.processedAt).toBeNull();
  });

  it('returns 400 when retrying a non-failed email job', async () => {
    const orderId = await createOrderAsUser(app, appDataSource);
    const queuedJob = await appDataSource.getRepository(EmailJobEntity).findOneByOrFail({
      aggregateId: String(orderId),
    });
    const adminToken = await login(app, 'admin@example.com');

    const response = await request(app.getHttpServer())
      .post(`/api/admin/email-jobs/${queuedJob.id}/retry`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(400);

    expect(response.body.message).toBe('Only failed email jobs can be retried');
  });

  it('returns 403 when non-admin user calls admin email jobs api', async () => {
    const userToken = await login(app, 'existing-user@example.com');

    await request(app.getHttpServer())
      .get('/api/admin/email-jobs')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(403);
  });
});

const login = async (
  app: INestApplication,
  email: string,
): Promise<string> => {
  const loginResponse = await request(app.getHttpServer())
    .post('/api/login')
    .send({
      email,
      password: '12345678',
    })
    .expect(200);

  return loginResponse.body.access_token as string;
};

const createOrderAsUser = async (
  app: INestApplication,
  dataSource: DataSource,
): Promise<number> => {
  const accessToken = await login(app, 'existing-user@example.com');
  const product = await dataSource.getRepository(ProductEntity).findOneByOrFail({
    slug: 'tai-nghe-bluetooth-sony-wh-1000xm5',
  });

  await request(app.getHttpServer())
    .post('/api/cart')
    .set('Authorization', `Bearer ${accessToken}`)
    .send({
      product_id: product.id,
      quantity: 1,
    })
    .expect(200);

  const response = await request(app.getHttpServer())
    .post('/api/orders')
    .set('Authorization', `Bearer ${accessToken}`)
    .send({
      shipping_address: '123 Đường A, Phường B, TP Hà Nội',
      phone_number: '0987654321',
      payment_method: 'COD',
    })
    .expect(201);

  return response.body.data.order_id as number;
};

const seedFailedEmailJob = async (
  dataSource: DataSource,
): Promise<EmailJobEntity> => {
  const emailJobRepository = dataSource.getRepository(EmailJobEntity);

  return await emailJobRepository.save(
    emailJobRepository.create({
      aggregateType: EmailAggregateType.SYSTEM,
      aggregateId: null,
      recipientEmail: 'ops@example.com',
      templateKey: EmailTemplateKey.DAILY_REVENUE_REPORT,
      payload: {
        subject: 'Daily revenue report failed delivery',
        html: '<p>Retry me</p>',
      },
      status: EmailJobStatus.FAILED,
      retryCount: 3,
      lastError: 'SMTP authentication failed',
      scheduledAt: new Date('2026-08-03T09:00:00.000Z'),
      processedAt: new Date('2026-08-03T09:05:00.000Z'),
    }),
  );
};

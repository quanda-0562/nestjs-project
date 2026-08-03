import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../../../src/app.module';
import { createAppValidationPipe } from '../../../src/common/pipes/app-validation.pipe';
import {
  EmailJobEntity,
  EmailJobStatus,
  ProductEntity,
} from '../../../src/database/entities';
import { I18nMiddleware } from '../../../src/i18n/i18n.middleware';
import { EmailQueueProcessor } from '../../../src/notifications/email-queue.processor';
import {
  destroyE2eDataSource,
  initializeE2eDataSource,
  resetE2eDatabase,
  resetE2eUploadsDirectory,
  seedAuthUserFixture,
  seedProductFixture,
} from '../support/e2e-database';

describe('Email queue processor (e2e)', () => {
  let app: INestApplication;
  let appDataSource: DataSource;
  let processor: EmailQueueProcessor;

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
    processor = app.get(EmailQueueProcessor);
  });

  beforeEach(async () => {
    await resetE2eDatabase();
    resetE2eUploadsDirectory();
    await seedAuthUserFixture();
    await seedProductFixture();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }

    await destroyE2eDataSource();
  });

  it('processes queued email jobs and marks them as sent', async () => {
    const accessToken = await login(app, 'existing-user@example.com');
    const product = await appDataSource.getRepository(ProductEntity).findOneByOrFail({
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

    const createOrderResponse = await request(app.getHttpServer())
      .post('/api/orders')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        shipping_address: '123 Đường A, Phường B, TP Hà Nội',
        phone_number: '0987654321',
        payment_method: 'COD',
      })
      .expect(201);

    const queuedJob = await appDataSource.getRepository(EmailJobEntity).findOneByOrFail({
      aggregateId: String(createOrderResponse.body.data.order_id),
    });
    expect(queuedJob.status).toBe(EmailJobStatus.PENDING);

    const processedCount = await processor.processDueJobsOnce();

    const processedJob = await appDataSource.getRepository(EmailJobEntity).findOneByOrFail({
      id: queuedJob.id,
    });

    expect(processedCount).toBe(1);
    expect(processedJob.status).toBe(EmailJobStatus.SENT);
    expect(processedJob.processedAt).toBeInstanceOf(Date);
    expect(processedJob.lastError).toBeNull();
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

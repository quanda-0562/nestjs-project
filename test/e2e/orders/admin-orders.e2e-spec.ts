import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../../../src/app.module';
import { createAppValidationPipe } from '../../../src/common/pipes/app-validation.pipe';
import {
  EmailJobEntity,
  EmailTemplateKey,
  OrderEntity,
  OrderStatus,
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

describe('Admin Orders APIs (e2e)', () => {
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

  it('lists all orders for admin with pagination filters', async () => {
    await createOrderAsUser(app, appDataSource, 'existing-user@example.com', 1);
    const adminToken = await login(app, 'admin@example.com');

    const response = await request(app.getHttpServer())
      .get('/api/admin/orders?page=1&limit=10&status=pending')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0]).toMatchObject({
      order_id: expect.any(Number),
      user_id: 1,
      user_email: 'existing-user@example.com',
      total_amount: 7500000,
      status: 'pending',
      created_at: expect.any(String),
    });
    expect(response.body.meta).toEqual({
      current_page: 1,
      total_pages: 1,
    });
  });

  it('gets order detail for admin', async () => {
    const orderId = await createOrderAsUser(
      app,
      appDataSource,
      'existing-user@example.com',
      2,
    );
    const adminToken = await login(app, 'admin@example.com');

    const response = await request(app.getHttpServer())
      .get(`/api/admin/orders/${orderId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(response.body).toEqual({
      order_id: orderId,
      user_id: 1,
      user_email: 'existing-user@example.com',
      status: 'pending',
      shipping_address: '123 Đường A, Phường B, TP Hà Nội',
      phone_number: '0987654321',
      payment_method: 'COD',
      total_amount: 15000000,
      created_at: expect.any(String),
      updated_at: expect.any(String),
      items: [
        {
          product_id: 1,
          name: 'Tai nghe Bluetooth Sony WH-1000XM5',
          price: 7500000,
          quantity: 2,
          item_total: 15000000,
        },
      ],
      status_history: [
        {
          from_status: null,
          to_status: 'pending',
          reason: null,
          changed_by_user_id: 1,
          created_at: expect.any(String),
        },
      ],
    });
  });

  it('updates order status from pending to processing', async () => {
    const orderId = await createOrderAsUser(
      app,
      appDataSource,
      'existing-user@example.com',
      1,
    );
    const adminToken = await login(app, 'admin@example.com');

    const response = await request(app.getHttpServer())
      .patch(`/api/admin/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'processing',
      })
      .expect(200);

    expect(response.body).toEqual({
      message: 'Order status updated successfully',
      data: {
        order_id: orderId,
        status: 'processing',
        updated_at: expect.any(String),
      },
    });

    const order = await appDataSource.getRepository(OrderEntity).findOneByOrFail({
      id: String(orderId),
    });
    const emailJobs = await appDataSource.getRepository(EmailJobEntity).find({
      where: {
        aggregateId: String(orderId),
      },
      order: {
        createdAt: 'ASC',
      },
    });
    expect(order.status).toBe(OrderStatus.PROCESSING);
    expect(emailJobs.at(-1)).toMatchObject({
      recipientEmail: 'existing-user@example.com',
      templateKey: EmailTemplateKey.ORDER_PROCESSING,
    });
  });

  it('rejects an order, stores reason, and restores product stock', async () => {
    const orderId = await createOrderAsUser(
      app,
      appDataSource,
      'existing-user@example.com',
      2,
    );
    const adminToken = await login(app, 'admin@example.com');

    const response = await request(app.getHttpServer())
      .patch(`/api/admin/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'rejected',
        reject_reason: 'Sản phẩm tạm thời hết hàng',
      })
      .expect(200);

    expect(response.body.data).toMatchObject({
      order_id: orderId,
      status: 'rejected',
    });

    const product = await appDataSource.getRepository(ProductEntity).findOneByOrFail({
      id: 1,
    });
    const order = await appDataSource.getRepository(OrderEntity).findOneOrFail({
      where: {
        id: String(orderId),
      },
      relations: {
        statusHistories: true,
      },
      order: {
        statusHistories: {
          createdAt: 'ASC',
        },
      },
    });
    const emailJobs = await appDataSource.getRepository(EmailJobEntity).find({
      where: {
        aggregateId: String(orderId),
      },
      order: {
        createdAt: 'ASC',
      },
    });

    expect(product.stockQuantity).toBe(50);
    expect(order.status).toBe(OrderStatus.REJECTED);
    expect(order.statusHistories.at(-1)).toMatchObject({
      fromStatus: OrderStatus.PENDING,
      toStatus: OrderStatus.REJECTED,
      reason: 'Sản phẩm tạm thời hết hàng',
      changedByUserId: 2,
    });
    expect(emailJobs.at(-1)).toMatchObject({
      recipientEmail: 'existing-user@example.com',
      templateKey: EmailTemplateKey.ORDER_REJECTED,
    });
  });

  it('returns 400 when rejected status is missing reject_reason', async () => {
    const orderId = await createOrderAsUser(
      app,
      appDataSource,
      'existing-user@example.com',
      1,
    );
    const adminToken = await login(app, 'admin@example.com');

    const response = await request(app.getHttpServer())
      .patch(`/api/admin/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'rejected',
      })
      .expect(400);

    expect(response.body.message).toContain(
      'reject_reason is required when status is rejected',
    );
  });

  it('returns 400 when admin tries an invalid status transition', async () => {
    const orderId = await createOrderAsUser(
      app,
      appDataSource,
      'existing-user@example.com',
      1,
    );
    const adminToken = await login(app, 'admin@example.com');

    await appDataSource.getRepository(OrderEntity).update(
      {
        id: String(orderId),
      },
      {
        status: OrderStatus.DELIVERED,
      },
    );

    const response = await request(app.getHttpServer())
      .patch(`/api/admin/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: 'rejected',
        reject_reason: 'Không hợp lệ',
      })
      .expect(400);

    expect(response.body.message).toBe('Order status transition is not allowed');
  });

  it('returns 403 when a non-admin user calls admin orders api', async () => {
    const userToken = await login(app, 'existing-user@example.com');

    await request(app.getHttpServer())
      .get('/api/admin/orders')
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

const addToCart = async (
  app: INestApplication,
  accessToken: string,
  productId: number,
  quantity: number,
): Promise<void> => {
  await request(app.getHttpServer())
    .post('/api/cart')
    .set('Authorization', `Bearer ${accessToken}`)
    .send({
      product_id: productId,
      quantity,
    })
    .expect(200);
};

const createOrderAsUser = async (
  app: INestApplication,
  dataSource: DataSource,
  email: string,
  quantity: number,
): Promise<number> => {
  const accessToken = await login(app, email);
  const product = await dataSource.getRepository(ProductEntity).findOneByOrFail({
    slug: 'tai-nghe-bluetooth-sony-wh-1000xm5',
  });

  await addToCart(app, accessToken, product.id, quantity);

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

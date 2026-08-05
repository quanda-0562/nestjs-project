import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../../../src/app.module';
import { createAppValidationPipe } from '../../../src/common/pipes/app-validation.pipe';
import {
  CartItemEntity,
  EmailJobEntity,
  EmailTemplateKey,
  OrderEntity,
  OrderStatus,
  ProductEntity,
  UserEntity,
  UserRole,
} from '../../../src/database/entities';
import { I18nMiddleware } from '../../../src/i18n/i18n.middleware';
import {
  destroyE2eDataSource,
  initializeE2eDataSource,
  resetE2eDatabase,
  resetE2eUploadsDirectory,
  seedAuthUserFixture,
  seedProductFixture,
} from '../support/e2e-database';
import { hash } from 'bcryptjs';

describe('Orders APIs (e2e)', () => {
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
    await seedProductFixture();
    await seedAnotherUser(appDataSource);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }

    await destroyE2eDataSource();
  });

  it('creates an order from cart items and clears the cart', async () => {
    const accessToken = await loginAsUser(app, 'existing-user@example.com');
    const product = await appDataSource.getRepository(ProductEntity).findOneByOrFail({
      slug: 'tai-nghe-bluetooth-sony-wh-1000xm5',
    });

    await addToCart(app, accessToken, product.id, 2);

    const response = await request(app.getHttpServer())
      .post('/api/orders')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        shipping_address: '123 Đường A, Phường B, TP Hà Nội',
        phone_number: '0987654321',
        payment_method: 'COD',
      })
      .expect(201);

    expect(response.body).toEqual({
      message: 'Order created successfully',
      data: {
        order_id: expect.any(Number),
        total_amount: 15000000,
        status: 'pending',
      },
    });

    const updatedProduct = await appDataSource.getRepository(ProductEntity).findOneByOrFail({
      id: product.id,
    });
    const remainingCartItems = await appDataSource.getRepository(CartItemEntity).findBy({
      userId: 1,
    });
    const emailJobs = await appDataSource.getRepository(EmailJobEntity).find({
      where: {
        aggregateId: String(response.body.data.order_id),
      },
    });

    expect(updatedProduct.stockQuantity).toBe(48);
    expect(remainingCartItems).toHaveLength(0);
    expect(emailJobs).toHaveLength(1);
    expect(emailJobs[0]).toMatchObject({
      recipientEmail: 'existing-user@example.com',
      templateKey: EmailTemplateKey.ORDER_CREATED,
    });
  });

  it('returns 400 when creating an order from an empty cart', async () => {
    const accessToken = await loginAsUser(app, 'existing-user@example.com');

    const response = await request(app.getHttpServer())
      .post('/api/orders')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        shipping_address: '123 Đường A, Phường B, TP Hà Nội',
        phone_number: '0987654321',
        payment_method: 'COD',
      })
      .expect(400);

    expect(response.body.message).toBe('Cart is empty');
  });

  it('lists authenticated user order history with pagination', async () => {
    const accessToken = await loginAsUser(app, 'existing-user@example.com');
    const product = await appDataSource.getRepository(ProductEntity).findOneByOrFail({
      slug: 'tai-nghe-bluetooth-sony-wh-1000xm5',
    });

    await addToCart(app, accessToken, product.id, 1);
    await request(app.getHttpServer())
      .post('/api/orders')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        shipping_address: '123 Đường A, Phường B, TP Hà Nội',
        phone_number: '0987654321',
        payment_method: 'COD',
      })
      .expect(201);

    const response = await request(app.getHttpServer())
      .get('/api/orders?page=1&limit=10&status=pending')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0]).toMatchObject({
      order_id: expect.any(Number),
      total_amount: 7500000,
      status: 'pending',
      created_at: expect.any(String),
    });
    expect(response.body.meta).toEqual({
      current_page: 1,
      total_pages: 1,
    });
  });

  it('gets order detail for the owning user', async () => {
    const accessToken = await loginAsUser(app, 'existing-user@example.com');
    const product = await appDataSource.getRepository(ProductEntity).findOneByOrFail({
      slug: 'tai-nghe-bluetooth-sony-wh-1000xm5',
    });

    await addToCart(app, accessToken, product.id, 2);
    const createOrderResponse = await request(app.getHttpServer())
      .post('/api/orders')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        shipping_address: '123 Đường A, Phường B, TP Hà Nội',
        phone_number: '0987654321',
        payment_method: 'COD',
      })
      .expect(201);

    const orderId = createOrderResponse.body.data.order_id as number;

    const response = await request(app.getHttpServer())
      .get(`/api/orders/${orderId}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    expect(response.body).toEqual({
      order_id: orderId,
      status: 'pending',
      shipping_address: '123 Đường A, Phường B, TP Hà Nội',
      payment_method: 'COD',
      total_amount: 15000000,
      created_at: expect.any(String),
      items: [
        {
          product_id: product.id,
          name: 'Tai nghe Bluetooth Sony WH-1000XM5',
          price: 7500000,
          quantity: 2,
          item_total: 15000000,
        },
      ],
    });
  });

  it('returns 403 when another user tries to access the order detail', async () => {
    const ownerToken = await loginAsUser(app, 'existing-user@example.com');
    const otherUserToken = await loginAsUser(app, 'other-user@example.com');
    const product = await appDataSource.getRepository(ProductEntity).findOneByOrFail({
      slug: 'tai-nghe-bluetooth-sony-wh-1000xm5',
    });

    await addToCart(app, ownerToken, product.id, 1);
    const createOrderResponse = await request(app.getHttpServer())
      .post('/api/orders')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        shipping_address: '123 Đường A, Phường B, TP Hà Nội',
        phone_number: '0987654321',
        payment_method: 'COD',
      })
      .expect(201);

    await request(app.getHttpServer())
      .get(`/api/orders/${createOrderResponse.body.data.order_id as number}`)
      .set('Authorization', `Bearer ${otherUserToken}`)
      .expect(403);
  });

  it('cancels a pending order and restores product stock', async () => {
    const accessToken = await loginAsUser(app, 'existing-user@example.com');
    const product = await appDataSource.getRepository(ProductEntity).findOneByOrFail({
      slug: 'tai-nghe-bluetooth-sony-wh-1000xm5',
    });

    await addToCart(app, accessToken, product.id, 2);
    const createOrderResponse = await request(app.getHttpServer())
      .post('/api/orders')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        shipping_address: '123 Đường A, Phường B, TP Hà Nội',
        phone_number: '0987654321',
        payment_method: 'COD',
      })
      .expect(201);

    const orderId = createOrderResponse.body.data.order_id as number;

    const response = await request(app.getHttpServer())
      .put(`/api/orders/${orderId}/cancel`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        cancel_reason: 'Thay đổi ý định',
      })
      .expect(200);

    expect(response.body).toEqual({
      message: 'Order cancelled successfully',
      data: {
        order_id: orderId,
        status: 'cancelled',
        updated_at: expect.any(String),
      },
    });

    const updatedProduct = await appDataSource.getRepository(ProductEntity).findOneByOrFail({
      id: product.id,
    });
    const updatedOrder = await appDataSource.getRepository(OrderEntity).findOneByOrFail({
      id: String(orderId),
    });

    expect(updatedProduct.stockQuantity).toBe(50);
    expect(updatedOrder.status).toBe(OrderStatus.CANCELLED);
  });

  it('returns 400 when cancelling an order that is no longer pending', async () => {
    const accessToken = await loginAsUser(app, 'existing-user@example.com');
    const product = await appDataSource.getRepository(ProductEntity).findOneByOrFail({
      slug: 'tai-nghe-bluetooth-sony-wh-1000xm5',
    });

    await addToCart(app, accessToken, product.id, 1);
    const createOrderResponse = await request(app.getHttpServer())
      .post('/api/orders')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        shipping_address: '123 Đường A, Phường B, TP Hà Nội',
        phone_number: '0987654321',
        payment_method: 'COD',
      })
      .expect(201);

    const orderId = createOrderResponse.body.data.order_id as number;
    await appDataSource.getRepository(OrderEntity).update(
      {
        id: String(orderId),
      },
      {
        status: OrderStatus.PROCESSING,
      },
    );

    const response = await request(app.getHttpServer())
      .put(`/api/orders/${orderId}/cancel`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        cancel_reason: 'Không cần nữa',
      })
      .expect(400);

    expect(response.body.message).toBe('Only pending orders can be cancelled');
  });
});

const loginAsUser = async (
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

const seedAnotherUser = async (dataSource: DataSource): Promise<void> => {
  const userRepository = dataSource.getRepository(UserEntity);

  await userRepository.save(
    userRepository.create({
      email: 'other-user@example.com',
      username: 'other-user',
      passwordHash: await hash('12345678', 10),
      role: UserRole.USER,
    }),
  );
};

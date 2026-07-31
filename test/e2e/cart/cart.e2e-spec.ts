import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../../../src/app.module';
import { createAppValidationPipe } from '../../../src/common/pipes/app-validation.pipe';
import { CartItemEntity, ProductEntity } from '../../../src/database/entities';
import { I18nMiddleware } from '../../../src/i18n/i18n.middleware';
import {
  destroyE2eDataSource,
  initializeE2eDataSource,
  resetE2eDatabase,
  resetE2eUploadsDirectory,
  seedAuthUserFixture,
  seedProductFixture,
} from '../support/e2e-database';

describe('Cart APIs (e2e)', () => {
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
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }

    await destroyE2eDataSource();
  });

  it('returns 401 when cart endpoints are called without an access token', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/cart')
      .expect(401);

    expect(response.body.message).toBe('Unauthorized');
  });

  it('adds a product to the authenticated user cart', async () => {
    const accessToken = await loginAsUser(app);
    const product = await appDataSource.getRepository(ProductEntity).findOneByOrFail({
      slug: 'tai-nghe-bluetooth-sony-wh-1000xm5',
    });

    const response = await request(app.getHttpServer())
      .post('/api/cart')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        product_id: product.id,
        quantity: 2,
      })
      .expect(200);

    expect(response.body).toEqual({
      message: 'success',
    });

    const cartItem = await appDataSource.getRepository(CartItemEntity).findOneByOrFail({
      userId: 1,
      productId: product.id,
    });

    expect(cartItem.quantity).toBe(2);
  });

  it('updates the quantity of an existing cart item', async () => {
    const accessToken = await loginAsUser(app);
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

    const response = await request(app.getHttpServer())
      .put(`/api/cart/${product.id}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        quantity: 3,
      })
      .expect(200);

    expect(response.body).toEqual({
      message: 'success',
    });

    const cartItem = await appDataSource.getRepository(CartItemEntity).findOneByOrFail({
      userId: 1,
      productId: product.id,
    });

    expect(cartItem.quantity).toBe(3);
  });

  it('returns 400 when requested quantity exceeds available stock', async () => {
    const accessToken = await loginAsUser(app);
    const product = await appDataSource.getRepository(ProductEntity).findOneByOrFail({
      slug: 'tai-nghe-bluetooth-sony-wh-1000xm5',
    });

    const response = await request(app.getHttpServer())
      .post('/api/cart')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        product_id: product.id,
        quantity: 51,
      })
      .expect(400);

    expect(response.body.message).toBe('Requested quantity exceeds available stock');
  });

  it('lists the authenticated user cart and calculates totals', async () => {
    const accessToken = await loginAsUser(app);
    const product = await appDataSource.getRepository(ProductEntity).findOneByOrFail({
      slug: 'tai-nghe-bluetooth-sony-wh-1000xm5',
    });

    await request(app.getHttpServer())
      .post('/api/cart')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        product_id: product.id,
        quantity: 2,
      })
      .expect(200);

    const response = await request(app.getHttpServer())
      .get('/api/cart')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    expect(response.body).toEqual({
      items: [
        {
          product_id: product.id,
          name: 'Tai nghe Bluetooth Sony WH-1000XM5',
          price: 7500000,
          quantity: 2,
          item_total: 15000000,
        },
      ],
      cart_total: 15000000,
    });
  });

  it('returns an empty cart with 200 when the user has no cart items', async () => {
    const accessToken = await loginAsUser(app);

    const response = await request(app.getHttpServer())
      .get('/api/cart')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    expect(response.body).toEqual({
      items: [],
      cart_total: 0,
    });
  });

  it('deletes one cart item', async () => {
    const accessToken = await loginAsUser(app);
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

    const response = await request(app.getHttpServer())
      .delete(`/api/cart/${product.id}`)
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    expect(response.body).toEqual({
      message: 'success',
    });

    const cartItem = await appDataSource.getRepository(CartItemEntity).findOneBy({
      userId: 1,
      productId: product.id,
    });

    expect(cartItem).toBeNull();
  });

  it('clears the whole cart', async () => {
    const accessToken = await loginAsUser(app);
    const product = await appDataSource.getRepository(ProductEntity).findOneByOrFail({
      slug: 'tai-nghe-bluetooth-sony-wh-1000xm5',
    });

    await request(app.getHttpServer())
      .post('/api/cart')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({
        product_id: product.id,
        quantity: 2,
      })
      .expect(200);

    const response = await request(app.getHttpServer())
      .delete('/api/cart')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    expect(response.body).toEqual({
      message: 'success',
    });

    const cartItems = await appDataSource.getRepository(CartItemEntity).findBy({
      userId: 1,
    });

    expect(cartItems).toHaveLength(0);
  });
});

const loginAsUser = async (app: INestApplication): Promise<string> => {
  const loginResponse = await request(app.getHttpServer())
    .post('/api/login')
    .send({
      email: 'existing-user@example.com',
      password: '12345678',
    })
    .expect(200);

  return loginResponse.body.access_token as string;
};

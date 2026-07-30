import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { join } from 'path';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../../src/app.module';
import { createAppValidationPipe } from '../../src/common/pipes/app-validation.pipe';
import { ProductEntity } from '../../src/database/entities';
import { I18nMiddleware } from '../../src/i18n/i18n.middleware';
import {
  destroyE2eDataSource,
  initializeE2eDataSource,
  resetE2eDatabase,
  resetE2eUploadsDirectory,
  seedAdminUserFixture,
  seedAuthUserFixture,
  seedProductFixture,
} from './support/e2e-database';

describe('Admin products (e2e)', () => {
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

  it('returns 403 when a non-admin user tries to access admin product routes', async () => {
    const loginResponse = await request(app.getHttpServer())
      .post('/api/login')
      .send({
        email: 'existing-user@example.com',
        password: '12345678',
      })
      .expect(200);

    const response = await request(app.getHttpServer())
      .get('/api/admin/products')
      .set('Authorization', `Bearer ${loginResponse.body.access_token}`)
      .expect(403);

    expect(response.body.message).toBe('Forbidden');
  });

  it('lists products for an admin user with pagination metadata', async () => {
    const adminToken = await loginAsAdmin(app);

    const response = await request(app.getHttpServer())
      .get('/api/admin/products?page=1&limit=10')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(response.body.meta).toEqual({
      current_page: 1,
      limit: 10,
      total_items: 1,
      total_pages: 1,
    });
    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0]).toMatchObject({
      name: 'Tai nghe Bluetooth Sony WH-1000XM5',
      slug: 'tai-nghe-bluetooth-sony-wh-1000xm5',
      price: 7500000,
      stock_quantity: 50,
      status: 'active',
    });
  });

  it('gets a product detail by id for an admin user', async () => {
    const adminToken = await loginAsAdmin(app);
    const productRepository = appDataSource.getRepository(ProductEntity);
    const existingProduct = await productRepository.findOneByOrFail({
      slug: 'tai-nghe-bluetooth-sony-wh-1000xm5',
    });

    const response = await request(app.getHttpServer())
      .get(`/api/admin/products/${existingProduct.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(response.body).toMatchObject({
      id: existingProduct.id,
      name: 'Tai nghe Bluetooth Sony WH-1000XM5',
      slug: 'tai-nghe-bluetooth-sony-wh-1000xm5',
      price: 7500000,
      original_price: 8500000,
      stock_quantity: 50,
      images: [
        'https://domain.com/images/products/sony-xm5-1.jpg',
        'https://domain.com/images/products/sony-xm5-2.jpg',
      ],
    });
  });

  it('creates a new product for an admin user', async () => {
    const adminToken = await loginAsAdmin(app);

    const response = await request(app.getHttpServer())
      .post('/api/admin/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('name', 'Bàn phím cơ Keychron K2')
      .field('price', '1990000')
      .field('original_price', '2190000')
      .field('stock_quantity', '25')
      .field('attributes', JSON.stringify({ layout: '75%' }))
      .field('status', 'active')
      .field('is_featured', 'false')
      .attach('images', join(process.cwd(), 'test/fixtures/images/product-1.png'))
      .expect(201);

    expect(response.body).toMatchObject({
      name: 'Bàn phím cơ Keychron K2',
      slug: 'ban-phim-co-keychron-k2',
      price: 1990000,
      original_price: 2190000,
      stock_quantity: 25,
    });
    expect(response.body.images).toHaveLength(1);
    expect(response.body.images[0]).toMatch(
      /^http:\/\/127\.0\.0\.1:\d+\/uploads\/products\/.+\.png$/,
    );
  });

  it('updates an existing product for an admin user', async () => {
    const adminToken = await loginAsAdmin(app);
    const productRepository = appDataSource.getRepository(ProductEntity);
    const existingProduct = await productRepository.findOneByOrFail({
      slug: 'tai-nghe-bluetooth-sony-wh-1000xm5',
    });

    const response = await request(app.getHttpServer())
      .put(`/api/admin/products/${existingProduct.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .field('name', 'Tai nghe Bluetooth Sony WH-1000XM5 Gen 2')
      .field('price', '7900000')
      .field('original_price', '8900000')
      .field('stock_quantity', '48')
      .attach('images', join(process.cwd(), 'test/fixtures/images/product-2.jpg'))
      .expect(200);

    expect(response.body).toMatchObject({
      id: existingProduct.id,
      name: 'Tai nghe Bluetooth Sony WH-1000XM5 Gen 2',
      slug: 'tai-nghe-bluetooth-sony-wh-1000xm5-gen-2',
      price: 7900000,
      original_price: 8900000,
      stock_quantity: 48,
    });
    expect(response.body.images).toHaveLength(1);
    expect(response.body.images[0]).toMatch(
      /^http:\/\/127\.0\.0\.1:\d+\/uploads\/products\/.+\.jpg$/,
    );
  });

  it('returns 400 when admin uploads an invalid product image file', async () => {
    const adminToken = await loginAsAdmin(app);

    const response = await request(app.getHttpServer())
      .post('/api/admin/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('name', 'Chuột Logitech MX Master 3S')
      .field('price', '2590000')
      .field('stock_quantity', '10')
      .attach('images', join(process.cwd(), 'package.json'))
      .expect(400);

    expect(response.body.message).toBe(
      'Only JPG and PNG images up to 5MB are allowed',
    );
  });

  it('returns an i18n error message when attributes JSON is invalid', async () => {
    const adminToken = await loginAsAdmin(app);

    const response = await request(app.getHttpServer())
      .post('/api/admin/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('name', 'Chuột Logitech MX Master 3S')
      .field('price', '2590000')
      .field('stock_quantity', '10')
      .field('attributes', '{"broken": }')
      .expect(400);

    expect(response.body.message).toBe('Invalid JSON object format');
  });

  it('returns Vietnamese validation messages when multipart payload is invalid', async () => {
    const adminToken = await loginAsAdmin(app);

    const response = await request(app.getHttpServer())
      .post('/api/admin/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .set('language', 'vi')
      .field('name', 'Chuột Logitech MX Master 3S')
      .field('price', '2590000')
      .field('stock_quantity', '-1')
      .expect(400);

    expect(response.body.message).toEqual(
      expect.arrayContaining(['stock_quantity không được nhỏ hơn 0']),
    );
  });

  it('soft deletes an existing product for an admin user', async () => {
    const adminToken = await loginAsAdmin(app);
    const productRepository = appDataSource.getRepository(ProductEntity);
    const existingProduct = await productRepository.findOneByOrFail({
      slug: 'tai-nghe-bluetooth-sony-wh-1000xm5',
    });

    const response = await request(app.getHttpServer())
      .delete(`/api/admin/products/${existingProduct.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(response.body).toEqual({
      message: 'success',
    });

    const deletedProduct = await productRepository.findOne({
      where: {
        id: existingProduct.id,
      },
      withDeleted: true,
    });

    expect(deletedProduct?.deletedAt).toBeInstanceOf(Date);
  });
});

const loginAsAdmin = async (app: INestApplication): Promise<string> => {
  const loginResponse = await request(app.getHttpServer())
    .post('/api/login')
    .send({
      email: 'admin@example.com',
      password: '12345678',
    })
    .expect(200);

  return loginResponse.body.access_token as string;
};

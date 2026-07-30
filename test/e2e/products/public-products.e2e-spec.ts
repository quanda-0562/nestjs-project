import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../../../src/app.module';
import { createAppValidationPipe } from '../../../src/common/pipes/app-validation.pipe';
import {
  ProductEntity,
  ProductImageEntity,
  ProductStatus,
} from '../../../src/database/entities';
import { I18nMiddleware } from '../../../src/i18n/i18n.middleware';
import {
  destroyE2eDataSource,
  initializeE2eDataSource,
  resetE2eDatabase,
  resetE2eUploadsDirectory,
  seedProductFixture,
} from '../support/e2e-database';

describe('Public products APIs (e2e)', () => {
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
    await seedProductFixture();
    await seedAdditionalProducts(appDataSource);
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }

    await destroyE2eDataSource();
  });

  it('returns featured active products only and respects the limit', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/products/featured?limit=1')
      .expect(200);

    expect(response.body).toEqual({
      message: 'success',
      data: [
        expect.objectContaining({
          id: expect.any(Number),
          name: expect.any(String),
          slug: expect.any(String),
          price: expect.any(Number),
          images: expect.any(Array),
        }),
      ],
    });
    expect(response.body.data).toHaveLength(1);
    expect(['tai-nghe-bluetooth-sony-wh-1000xm5', 'loa-bluetooth-jbl-flip-6']).toContain(
      response.body.data[0].slug,
    );
  });

  it('lists products with keyword, price filters, sorting and pagination', async () => {
    const response = await request(app.getHttpServer())
      .get(
        '/api/products?keyword=bluetooth&min_price=1000000&max_price=8000000&page=1&limit=2&sort_by=price_asc',
      )
      .expect(200);

    expect(response.body.message).toBe('success');
    expect(response.body.data).toHaveLength(2);
    expect(response.body.data[0]).toMatchObject({
      name: 'Loa Bluetooth JBL Flip 6',
      slug: 'loa-bluetooth-jbl-flip-6',
      price: 3200000,
    });
    expect(response.body.data[1]).toMatchObject({
      name: 'Tai nghe Bluetooth Sony WH-1000XM5',
      slug: 'tai-nghe-bluetooth-sony-wh-1000xm5',
      price: 7500000,
    });
    expect(response.body.meta).toEqual({
      current_page: 1,
      total_pages: 1,
      total_items: 2,
    });
  });

  it('returns 400 when min_price is greater than max_price', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/products?min_price=9000000&max_price=1000000')
      .expect(400);

    expect(response.body.message).toBe('min_price cannot be greater than max_price');
  });

  it('returns localized validation errors for invalid public product query params', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/products?min_price=abc&limit=0&sort_by=unknown')
      .expect(400);

    expect(response.body.message).toEqual(
      expect.arrayContaining([
        'min_price must be a valid number',
        'limit must not be less than 1',
        'sort_by must be one of the following values: newest, price_asc, price_desc',
      ]),
    );
  });

  it('returns Vietnamese validation errors for invalid featured query params', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/products/featured?limit=abc')
      .set('language', 'vi')
      .expect(400);

    expect(response.body.message).toEqual(
      expect.arrayContaining(['limit phải là số nguyên']),
    );
  });

  it('gets public product detail by slug', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/products/tai-nghe-bluetooth-sony-wh-1000xm5')
      .expect(200);

    expect(response.body).toMatchObject({
      message: 'success',
      data: {
        name: 'Tai nghe Bluetooth Sony WH-1000XM5',
        slug: 'tai-nghe-bluetooth-sony-wh-1000xm5',
        description: 'Tai nghe chống ồn chủ động không dây cao cấp từ Sony...',
        price: 7500000,
        original_price: 8500000,
        stock_quantity: 50,
        status: 'active',
      },
    });
    expect(response.body.data.images).toEqual([
      'https://domain.com/images/products/sony-xm5-1.jpg',
      'https://domain.com/images/products/sony-xm5-2.jpg',
    ]);
  });

  it('gets public product detail by numeric id', async () => {
    const productRepository = appDataSource.getRepository(ProductEntity);
    const existingProduct = await productRepository.findOneByOrFail({
      slug: 'tai-nghe-bluetooth-sony-wh-1000xm5',
    });

    const response = await request(app.getHttpServer())
      .get(`/api/products/${existingProduct.id}`)
      .expect(200);

    expect(response.body.message).toBe('success');
    expect(response.body.data).toMatchObject({
      id: existingProduct.id,
      slug: 'tai-nghe-bluetooth-sony-wh-1000xm5',
    });
  });

  it('returns 404 for inactive or soft-deleted products', async () => {
    await request(app.getHttpServer())
      .get('/api/products/man-hinh-lg-ultrafine-5k')
      .expect(404);

    await request(app.getHttpServer())
      .get('/api/products/tai-nghe-airpods-max')
      .expect(404);
  });
});

const seedAdditionalProducts = async (dataSource: DataSource): Promise<void> => {
  const productRepository = dataSource.getRepository(ProductEntity);
  const productImageRepository = dataSource.getRepository(ProductImageEntity);

  const visibleBluetoothSpeaker = await productRepository.save(
    productRepository.create({
      name: 'Loa Bluetooth JBL Flip 6',
      slug: 'loa-bluetooth-jbl-flip-6',
      description: 'Loa di động chống nước cho nhu cầu giải trí.',
      price: '3200000.00',
      originalPrice: '3500000.00',
      stockQuantity: 12,
      attributes: {
        battery: '12 hours',
      },
      status: ProductStatus.ACTIVE,
      isFeatured: true,
    }),
  );

  const inactiveMonitor = await productRepository.save(
    productRepository.create({
      name: 'Màn hình LG UltraFine 5K',
      slug: 'man-hinh-lg-ultrafine-5k',
      description: 'Màn hình độ phân giải cao dành cho designer.',
      price: '25900000.00',
      originalPrice: null,
      stockQuantity: 4,
      attributes: {
        size: '27 inch',
      },
      status: ProductStatus.INACTIVE,
      isFeatured: true,
    }),
  );

  const softDeletedHeadphones = await productRepository.save(
    productRepository.create({
      name: 'Tai nghe AirPods Max',
      slug: 'tai-nghe-airpods-max',
      description: 'Tai nghe chụp tai cao cấp.',
      price: '12900000.00',
      originalPrice: '13900000.00',
      stockQuantity: 8,
      attributes: {
        brand: 'Apple',
      },
      status: ProductStatus.ACTIVE,
      isFeatured: false,
    }),
  );

  await productRepository.softDelete({
    id: softDeletedHeadphones.id,
  });

  await productImageRepository.save([
    productImageRepository.create({
      productId: visibleBluetoothSpeaker.id,
      imageUrl: 'https://domain.com/images/products/jbl-flip-6.jpg',
      isPrimary: true,
      sortOrder: 0,
    }),
    productImageRepository.create({
      productId: inactiveMonitor.id,
      imageUrl: 'https://domain.com/images/products/lg-ultrafine-5k.jpg',
      isPrimary: true,
      sortOrder: 0,
    }),
    productImageRepository.create({
      productId: softDeletedHeadphones.id,
      imageUrl: 'https://domain.com/images/products/airpods-max.jpg',
      isPrimary: true,
      sortOrder: 0,
    }),
  ]);
};

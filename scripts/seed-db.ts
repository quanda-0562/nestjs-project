import 'reflect-metadata';
import { hash } from 'bcryptjs';
import dataSource from '../src/database/data-source';
import {
  AccessTokenBlacklistEntity,
  CartItemEntity,
  EmailAggregateType,
  EmailJobEntity,
  EmailJobStatus,
  EmailTemplateKey,
  OrderEntity,
  OrderItemEntity,
  OrderPaymentMethod,
  OrderStatus,
  OrderStatusHistoryEntity,
  ProductEntity,
  ProductImageEntity,
  ProductStatus,
  ScheduledJobKey,
  ScheduledJobLogEntity,
  ScheduledJobStatus,
  UserEntity,
  UserRole,
  UserRefreshTokenEntity,
} from '../src/database/entities';

const assertDevelopmentDatabase = (): void => {
  const nodeEnv = process.env.NODE_ENV ?? 'development';
  const databaseHost = process.env.DATABASE_HOST ?? 'localhost';

  if (nodeEnv !== 'development') {
    throw new Error('db:seed is only allowed when NODE_ENV=development');
  }

  if (!['localhost', '127.0.0.1'].includes(databaseHost)) {
    throw new Error('db:seed is only allowed for a local PostgreSQL host');
  }
};

const truncateTables = async (): Promise<void> => {
  await dataSource.query(`
    TRUNCATE TABLE
      "scheduled_job_logs",
      "email_jobs",
      "order_status_histories",
      "order_items",
      "orders",
      "cart_items",
      "access_token_blacklist",
      "user_refresh_tokens",
      "product_images",
      "products",
      "users"
    RESTART IDENTITY CASCADE
  `);
};

const seed = async (): Promise<void> => {
  assertDevelopmentDatabase();
  await dataSource.initialize();

  try {
    await truncateTables();

    const userRepository = dataSource.getRepository(UserEntity);
    const productRepository = dataSource.getRepository(ProductEntity);
    const productImageRepository = dataSource.getRepository(ProductImageEntity);
    const refreshTokenRepository = dataSource.getRepository(UserRefreshTokenEntity);
    const blacklistRepository = dataSource.getRepository(AccessTokenBlacklistEntity);
    const cartRepository = dataSource.getRepository(CartItemEntity);
    const orderRepository = dataSource.getRepository(OrderEntity);
    const orderItemRepository = dataSource.getRepository(OrderItemEntity);
    const orderStatusHistoryRepository = dataSource.getRepository(OrderStatusHistoryEntity);
    const emailJobRepository = dataSource.getRepository(EmailJobEntity);
    const scheduledJobLogRepository = dataSource.getRepository(ScheduledJobLogEntity);
    const adminPasswordHash = await hash('12345678', 10);

    const users = await userRepository.save([
      userRepository.create({
        username: 'admin',
        email: 'admin@gmail.com',
        passwordHash: adminPasswordHash,
        role: UserRole.ADMIN,
      }),
      userRepository.create({
        username: 'alice',
        email: 'alice@example.com',
        passwordHash: 'hashed-password-alice',
        role: UserRole.USER,
      }),
      userRepository.create({
        username: 'bob',
        email: 'bob@example.com',
        passwordHash: 'hashed-password-bob',
        role: UserRole.USER,
      }),
    ]);

    const [adminUser, aliceUser, bobUser] = users;

    const products = await productRepository.save([
      productRepository.create({
        name: 'Mechanical Keyboard K8 Pro',
        slug: 'mechanical-keyboard-k8-pro',
        description: 'Wireless mechanical keyboard with hot-swappable switches.',
        price: '89.99',
        originalPrice: '109.99',
        stockQuantity: 25,
        attributes: {
          layout: '75%',
          connection: ['Bluetooth', 'USB-C'],
          switch: 'Brown',
        },
        status: ProductStatus.ACTIVE,
        isFeatured: true,
      }),
      productRepository.create({
        name: 'Ergonomic Mouse MX Vertical',
        slug: 'ergonomic-mouse-mx-vertical',
        description: 'Ergonomic vertical mouse for daily productivity work.',
        price: '74.50',
        originalPrice: null,
        stockQuantity: 18,
        attributes: {
          dpi: 4000,
          battery: 'USB-C rechargeable',
        },
        status: ProductStatus.ACTIVE,
        isFeatured: true,
      }),
      productRepository.create({
        name: 'USB-C Dock 8-in-1',
        slug: 'usb-c-dock-8-in-1',
        description: 'Docking station with HDMI, USB, Ethernet and power delivery.',
        price: '59.00',
        originalPrice: '69.00',
        stockQuantity: 42,
        attributes: {
          ports: 8,
          powerDelivery: '100W',
        },
        status: ProductStatus.ACTIVE,
        isFeatured: false,
      }),
    ]);

    const [keyboard, mouse, dock] = products;

    await productImageRepository.save([
      productImageRepository.create({
        productId: keyboard.id,
        imageUrl: 'https://example.com/images/keyboard-k8-pro-main.jpg',
        isPrimary: true,
        sortOrder: 0,
      }),
      productImageRepository.create({
        productId: keyboard.id,
        imageUrl: 'https://example.com/images/keyboard-k8-pro-side.jpg',
        isPrimary: false,
        sortOrder: 1,
      }),
      productImageRepository.create({
        productId: mouse.id,
        imageUrl: 'https://example.com/images/mx-vertical-main.jpg',
        isPrimary: true,
        sortOrder: 0,
      }),
      productImageRepository.create({
        productId: dock.id,
        imageUrl: 'https://example.com/images/dock-8-in-1-main.jpg',
        isPrimary: true,
        sortOrder: 0,
      }),
    ]);

    await refreshTokenRepository.save([
      refreshTokenRepository.create({
        userId: aliceUser.id,
        tokenHash: 'refresh-token-hash-alice-1',
        expiresAt: new Date('2026-08-01T00:00:00Z'),
      }),
      refreshTokenRepository.create({
        userId: bobUser.id,
        tokenHash: 'refresh-token-hash-bob-1',
        expiresAt: new Date('2026-08-03T00:00:00Z'),
      }),
    ]);

    await blacklistRepository.save([
      blacklistRepository.create({
        userId: aliceUser.id,
        jti: 'access-jti-alice-old-session',
        expiresAt: new Date('2026-07-18T00:00:00Z'),
      }),
    ]);

    await cartRepository.save([
      cartRepository.create({
        userId: aliceUser.id,
        productId: dock.id,
        quantity: 1,
      }),
      cartRepository.create({
        userId: bobUser.id,
        productId: mouse.id,
        quantity: 2,
      }),
    ]);

    const orders = await orderRepository.save([
      orderRepository.create({
        userId: aliceUser.id,
        shippingAddress: '12 Nguyen Hue, District 1, Ho Chi Minh City',
        phoneNumber: '0901000001',
        paymentMethod: OrderPaymentMethod.COD,
        totalAmount: '164.49',
        status: OrderStatus.PROCESSING,
      }),
      orderRepository.create({
        userId: bobUser.id,
        shippingAddress: '34 Le Loi, District 1, Ho Chi Minh City',
        phoneNumber: '0901000002',
        paymentMethod: OrderPaymentMethod.COD,
        totalAmount: '59.00',
        status: OrderStatus.PENDING,
      }),
    ]);

    const [aliceOrder, bobOrder] = orders;

    await orderItemRepository.save([
      orderItemRepository.create({
        orderId: aliceOrder.id,
        productId: keyboard.id,
        productName: keyboard.name,
        productSlug: keyboard.slug,
        productImage: 'https://example.com/images/keyboard-k8-pro-main.jpg',
        unitPrice: '89.99',
        quantity: 1,
        itemTotal: '89.99',
      }),
      orderItemRepository.create({
        orderId: aliceOrder.id,
        productId: mouse.id,
        productName: mouse.name,
        productSlug: mouse.slug,
        productImage: 'https://example.com/images/mx-vertical-main.jpg',
        unitPrice: '74.50',
        quantity: 1,
        itemTotal: '74.50',
      }),
      orderItemRepository.create({
        orderId: bobOrder.id,
        productId: dock.id,
        productName: dock.name,
        productSlug: dock.slug,
        productImage: 'https://example.com/images/dock-8-in-1-main.jpg',
        unitPrice: '59.00',
        quantity: 1,
        itemTotal: '59.00',
      }),
    ]);

    await orderStatusHistoryRepository.save([
      orderStatusHistoryRepository.create({
        orderId: aliceOrder.id,
        fromStatus: null,
        toStatus: OrderStatus.PENDING,
        reason: 'Order created by customer',
        changedByUserId: aliceUser.id,
      }),
      orderStatusHistoryRepository.create({
        orderId: aliceOrder.id,
        fromStatus: OrderStatus.PENDING,
        toStatus: OrderStatus.PROCESSING,
        reason: 'Admin confirmed stock and started processing',
        changedByUserId: adminUser.id,
      }),
      orderStatusHistoryRepository.create({
        orderId: bobOrder.id,
        fromStatus: null,
        toStatus: OrderStatus.PENDING,
        reason: 'Order created by customer',
        changedByUserId: bobUser.id,
      }),
    ]);

    await emailJobRepository.save([
      emailJobRepository.create({
        aggregateType: EmailAggregateType.ORDER,
        aggregateId: aliceOrder.id,
        recipientEmail: aliceUser.email,
        templateKey: EmailTemplateKey.ORDER_CREATED,
        payload: {
          orderId: aliceOrder.id,
          customerName: aliceUser.username,
        },
        status: EmailJobStatus.SENT,
        retryCount: 0,
        scheduledAt: new Date('2026-07-17T08:00:00Z'),
        processedAt: new Date('2026-07-17T08:01:00Z'),
      }),
      emailJobRepository.create({
        aggregateType: EmailAggregateType.SYSTEM,
        aggregateId: null,
        recipientEmail: adminUser.email,
        templateKey: EmailTemplateKey.DAILY_REVENUE_REPORT,
        payload: {
          reportDate: '2026-07-16',
          totalRevenue: '164.49',
          deliveredOrders: 0,
          cancelledOrders: 0,
        },
        status: EmailJobStatus.PENDING,
        retryCount: 0,
        scheduledAt: new Date('2026-07-17T00:30:00Z'),
        processedAt: null,
      }),
    ]);

    await scheduledJobLogRepository.save([
      scheduledJobLogRepository.create({
        jobKey: ScheduledJobKey.DAILY_REVENUE_REPORT,
        reportDate: '2026-07-16',
        status: ScheduledJobStatus.SUCCESS,
        startedAt: new Date('2026-07-17T00:30:00Z'),
        finishedAt: new Date('2026-07-17T00:31:30Z'),
        summary: {
          totalRevenue: '164.49',
          deliveredOrders: 0,
          cancelledOrders: 0,
        },
        errorMessage: null,
      }),
    ]);

    console.log('Seed completed successfully.');
  } finally {
    await dataSource.destroy();
  }
};

seed().catch((error) => {
  console.error('Seed failed:', error);
  process.exit(1);
});

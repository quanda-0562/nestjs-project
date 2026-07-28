import * as dotenv from 'dotenv';
import { hash } from 'bcryptjs';
import { mkdirSync, rmSync } from 'fs';
import { Client } from 'pg';
import { DataSource } from 'typeorm';
import { getEnvFilePaths, validateEnv } from '../../../src/config/env.config';
import {
  AccessTokenBlacklistEntity,
  ProductEntity,
  ProductImageEntity,
  ProductStatus,
  UserEntity,
  UserRefreshTokenEntity,
  UserRole,
} from '../../../src/database/entities';
import { InitEcommerceSchema1784274255158 } from '../../../src/database/migrations/1784274255158-InitEcommerceSchema';
import { createDatabaseOptions } from '../../../src/database/database.shared';
import { PRODUCT_UPLOAD_DIRECTORY } from '../../../src/products/product-upload.utils';

dotenv.config({
  path: getEnvFilePaths('test'),
});

const env = validateEnv(process.env);

const escapeIdentifier = (value: string): string => {
  return `"${value.replaceAll('"', '""')}"`;
};

const createAdminDataSource = (): DataSource => {
  return new DataSource({
    type: 'postgres',
    host: env.DATABASE_HOST || 'localhost',
    port: parseInt(env.DATABASE_PORT || '5432', 10),
    username: env.DATABASE_USER || 'postgres',
    password: env.DATABASE_PASSWORD || '',
    database: 'postgres',
  });
};

export const e2eDataSource = new DataSource({
  ...createDatabaseOptions(env, {
    migrations: [InitEcommerceSchema1784274255158],
  }),
  migrationsTableName: 'typeorm_migrations',
});

export const ensureTestDatabaseExists = async (): Promise<void> => {
  const client = new Client({
    host: env.DATABASE_HOST || 'localhost',
    port: parseInt(env.DATABASE_PORT || '5432', 10),
    user: env.DATABASE_USER || 'postgres',
    password: env.DATABASE_PASSWORD || '',
    database: 'postgres',
  });

  await client.connect();

  try {
    const result = await client.query<{ exists: boolean }>(
      'SELECT EXISTS(SELECT 1 FROM pg_database WHERE datname = $1) AS "exists"',
      [env.DATABASE_NAME || 'nestjs_project_test'],
    );

    if (!result.rows[0]?.exists) {
      await client.query(
        `CREATE DATABASE ${escapeIdentifier(env.DATABASE_NAME || 'nestjs_project_test')}`,
      );
    }
  } finally {
    await client.end();
  }
};

export const initializeE2eDataSource = async (): Promise<void> => {
  await ensureTestDatabaseExists();

  if (!e2eDataSource.isInitialized) {
    await e2eDataSource.initialize();
  }
};

export const resetE2eDatabase = async (): Promise<void> => {
  await initializeE2eDataSource();

  await e2eDataSource.query('DROP SCHEMA IF EXISTS public CASCADE');
  await e2eDataSource.query('CREATE SCHEMA public');
  await e2eDataSource.query('GRANT ALL ON SCHEMA public TO CURRENT_USER');
  await e2eDataSource.query('GRANT ALL ON SCHEMA public TO public');
  await e2eDataSource.runMigrations();
};

export const resetE2eUploadsDirectory = (): void => {
  rmSync(PRODUCT_UPLOAD_DIRECTORY, {
    recursive: true,
    force: true,
  });
  mkdirSync(PRODUCT_UPLOAD_DIRECTORY, {
    recursive: true,
  });
};

export const seedAuthUserFixture = async (): Promise<UserEntity> => {
  await initializeE2eDataSource();

  const userRepository = e2eDataSource.getRepository(UserEntity);

  return await userRepository.save(
    userRepository.create({
      email: 'existing-user@example.com',
      username: 'existing-user',
      passwordHash: await hash('12345678', 10),
      role: UserRole.USER,
    }),
  );
};

export const seedAdminUserFixture = async (): Promise<UserEntity> => {
  await initializeE2eDataSource();

  const userRepository = e2eDataSource.getRepository(UserEntity);

  return await userRepository.save(
    userRepository.create({
      email: 'admin@example.com',
      username: 'admin',
      passwordHash: await hash('12345678', 10),
      role: UserRole.ADMIN,
    }),
  );
};

export const seedProductFixture = async (): Promise<void> => {
  await initializeE2eDataSource();

  const productRepository = e2eDataSource.getRepository(ProductEntity);
  const productImageRepository = e2eDataSource.getRepository(ProductImageEntity);

  const product = await productRepository.save(
    productRepository.create({
      name: 'Tai nghe Bluetooth Sony WH-1000XM5',
      slug: 'tai-nghe-bluetooth-sony-wh-1000xm5',
      description: 'Tai nghe chống ồn chủ động không dây cao cấp từ Sony...',
      price: '7500000.00',
      originalPrice: '8500000.00',
      stockQuantity: 50,
      attributes: {
        warranty: '12 tháng',
      },
      status: ProductStatus.ACTIVE,
      isFeatured: true,
    }),
  );

  await productImageRepository.save([
    productImageRepository.create({
      productId: product.id,
      imageUrl: 'https://domain.com/images/products/sony-xm5-1.jpg',
      isPrimary: true,
      sortOrder: 0,
    }),
    productImageRepository.create({
      productId: product.id,
      imageUrl: 'https://domain.com/images/products/sony-xm5-2.jpg',
      isPrimary: false,
      sortOrder: 1,
    }),
  ]);
};

export const getAuthRepositories = async (): Promise<{
  userRepository: ReturnType<typeof e2eDataSource.getRepository<UserEntity>>;
  refreshTokenRepository: ReturnType<typeof e2eDataSource.getRepository<UserRefreshTokenEntity>>;
  accessTokenBlacklistRepository: ReturnType<
    typeof e2eDataSource.getRepository<AccessTokenBlacklistEntity>
  >;
}> => {
  await initializeE2eDataSource();

  return {
    userRepository: e2eDataSource.getRepository(UserEntity),
    refreshTokenRepository: e2eDataSource.getRepository(UserRefreshTokenEntity),
    accessTokenBlacklistRepository: e2eDataSource.getRepository(
      AccessTokenBlacklistEntity,
    ),
  };
};

export const destroyE2eDataSource = async (): Promise<void> => {
  if (e2eDataSource.isInitialized) {
    await e2eDataSource.destroy();
  }
};

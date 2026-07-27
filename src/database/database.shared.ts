import { DataSourceOptions } from 'typeorm';
import {
  AccessTokenBlacklistEntity,
  CartItemEntity,
  EmailJobEntity,
  OrderEntity,
  OrderItemEntity,
  OrderStatusHistoryEntity,
  ProductEntity,
  ProductImageEntity,
  ScheduledJobLogEntity,
  UserEntity,
  UserRefreshTokenEntity,
} from './entities';

type DatabaseEnvSource = {
  NODE_ENV?: string;
  DATABASE_HOST?: string;
  DATABASE_PORT?: string;
  DATABASE_USER?: string;
  DATABASE_PASSWORD?: string;
  DATABASE_NAME?: string;
  DATABASE_LOGGING?: string;
  DATABASE_SYNCHRONIZE?: string;
  DATABASE_DROP_SCHEMA?: string;
  DATABASE_RUN_MIGRATIONS?: string;
};

export const databaseEntities = [
  UserEntity,
  ProductEntity,
  ProductImageEntity,
  UserRefreshTokenEntity,
  AccessTokenBlacklistEntity,
  CartItemEntity,
  OrderEntity,
  OrderItemEntity,
  OrderStatusHistoryEntity,
  EmailJobEntity,
  ScheduledJobLogEntity,
];

export const createDatabaseOptions = (
  env: DatabaseEnvSource,
  options?: {
    migrations?: DataSourceOptions['migrations'];
  },
): DataSourceOptions => {
  const nodeEnv = env.NODE_ENV ?? 'development';

  return {
    type: 'postgres',
    host: env.DATABASE_HOST || 'localhost',
    port: parseInt(env.DATABASE_PORT || '5432', 10),
    username: env.DATABASE_USER || 'postgres',
    password: env.DATABASE_PASSWORD || '',
    database: env.DATABASE_NAME || 'nestjs_project',
    entities: databaseEntities,
    synchronize: env.DATABASE_SYNCHRONIZE === 'true',
    dropSchema: env.DATABASE_DROP_SCHEMA === 'true',
    migrationsRun: env.DATABASE_RUN_MIGRATIONS === 'true',
    migrations:
      options?.migrations ??
      (nodeEnv !== 'test' ? ['dist/src/database/migrations/*.js'] : []),
    logging: env.DATABASE_LOGGING === 'true' ? ['query', 'error'] : false,
  };
};

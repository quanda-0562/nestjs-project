import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { createDatabaseOptions } from './database.shared';

export const getTypeOrmConfig = (
  configService: ConfigService,
): TypeOrmModuleOptions => {
  return {
    ...createDatabaseOptions({
      NODE_ENV: configService.get<string>('NODE_ENV', 'development'),
      DATABASE_HOST: configService.get<string>('DATABASE_HOST', 'localhost'),
      DATABASE_PORT: String(configService.get<number>('DATABASE_PORT', 5432)),
      DATABASE_USER: configService.get<string>('DATABASE_USER', 'postgres'),
      DATABASE_PASSWORD: configService.get<string>('DATABASE_PASSWORD', ''),
      DATABASE_NAME: configService.get<string>('DATABASE_NAME', 'nestjs_project'),
      DATABASE_LOGGING: configService.get<string>('DATABASE_LOGGING', 'false'),
      DATABASE_SYNCHRONIZE: configService.get<string>('DATABASE_SYNCHRONIZE', 'false'),
      DATABASE_DROP_SCHEMA: configService.get<string>('DATABASE_DROP_SCHEMA', 'false'),
      DATABASE_RUN_MIGRATIONS: configService.get<string>('DATABASE_RUN_MIGRATIONS', 'false'),
    }),
  };
};

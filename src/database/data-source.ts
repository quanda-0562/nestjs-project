import * as dotenv from 'dotenv';
import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { getEnvFilePaths, validateEnv } from '../config/env.config';
import { createDatabaseOptions } from './database.shared';

dotenv.config({
  path: getEnvFilePaths(),
});

const env = validateEnv(process.env);

const dataSource = new DataSource({
  ...createDatabaseOptions(env, {
    migrations: ['dist/src/database/migrations/*.js'],
  }),
  migrationsTableName: 'typeorm_migrations',
});

export default dataSource;

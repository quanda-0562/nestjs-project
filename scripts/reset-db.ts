import 'reflect-metadata';
import { execSync } from 'node:child_process';
import dataSource from '../src/database/data-source';

const assertDevelopmentDatabase = (): void => {
  const nodeEnv = process.env.NODE_ENV ?? 'development';
  const databaseHost = process.env.DATABASE_HOST ?? 'localhost';

  if (nodeEnv !== 'development') {
    throw new Error('db:reset is only allowed when NODE_ENV=development');
  }

  if (!['localhost', '127.0.0.1'].includes(databaseHost)) {
    throw new Error('db:reset is only allowed for a local PostgreSQL host');
  }
};

const resetDatabase = async (): Promise<void> => {
  assertDevelopmentDatabase();
  await dataSource.initialize();

  try {
    await dataSource.query('DROP SCHEMA IF EXISTS public CASCADE');
    await dataSource.query('CREATE SCHEMA public');
    await dataSource.query('GRANT ALL ON SCHEMA public TO CURRENT_USER');
    await dataSource.query('GRANT ALL ON SCHEMA public TO public');
  } finally {
    await dataSource.destroy();
  }

  execSync('npm run migration:run', {
    stdio: 'inherit',
  });

  execSync('npm run db:seed', {
    stdio: 'inherit',
  });

  console.log('Database reset completed successfully.');
};

resetDatabase().catch((error) => {
  console.error('Database reset failed:', error);
  process.exit(1);
});

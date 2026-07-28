import 'reflect-metadata';
import { hash } from 'bcryptjs';
import dataSource from '../src/database/data-source';
import { UserEntity, UserRole } from '../src/database/entities';

const assertDevelopmentDatabase = (): void => {
  const nodeEnv = process.env.NODE_ENV ?? 'development';
  const databaseHost = process.env.DATABASE_HOST ?? 'localhost';

  if (nodeEnv !== 'development') {
    throw new Error('create-admin is only allowed when NODE_ENV=development');
  }

  if (!['localhost', '127.0.0.1'].includes(databaseHost)) {
    throw new Error('create-admin is only allowed for a local PostgreSQL host');
  }
};

const createAdmin = async (): Promise<void> => {
  assertDevelopmentDatabase();
  await dataSource.initialize();

  try {
    const userRepository = dataSource.getRepository(UserEntity);
    const passwordHash = await hash('12345678', 10);

    const existingUser = await userRepository.findOne({
      where: {
        email: 'admin@gmail.com',
      },
    });

    const existingAdminUsername = await userRepository.findOne({
      where: {
        username: 'admin',
      },
    });

    if (existingUser) {
      await userRepository.save(
        userRepository.create({
          ...existingUser,
          username: 'admin',
          passwordHash,
          role: UserRole.ADMIN,
        }),
      );

      console.log('Updated admin account: admin@gmail.com');
      return;
    }

    if (existingAdminUsername) {
      await userRepository.save(
        userRepository.create({
          ...existingAdminUsername,
          email: 'admin@gmail.com',
          passwordHash,
          role: UserRole.ADMIN,
        }),
      );

      console.log('Updated existing admin username to admin@gmail.com');
      return;
    }

    await userRepository.save(
      userRepository.create({
        username: 'admin',
        email: 'admin@gmail.com',
        passwordHash,
        role: UserRole.ADMIN,
      }),
    );

    console.log('Created admin account: admin@gmail.com');
  } finally {
    if (dataSource.isInitialized) {
      await dataSource.destroy();
    }
  }
};

void createAdmin();

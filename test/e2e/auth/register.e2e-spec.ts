import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { DataSource } from 'typeorm';
import request from 'supertest';
import { AppModule } from '../../../src/app.module';
import { createAppValidationPipe } from '../../../src/common/pipes/app-validation.pipe';
import { UserEntity, UserRefreshTokenEntity } from '../../../src/database/entities';
import { I18nMiddleware } from '../../../src/i18n/i18n.middleware';
import {
  destroyE2eDataSource,
  initializeE2eDataSource,
  resetE2eDatabase,
  seedAuthUserFixture,
} from '../support/e2e-database';

describe('POST /api/register (e2e)', () => {
  let app: INestApplication;
  let appDataSource: DataSource;

  beforeAll(async () => {
    await initializeE2eDataSource();
    await resetE2eDatabase();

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
    await seedAuthUserFixture();
  });

  afterAll(async () => {
    if (app) {
      await app.close();
    }

    await destroyE2eDataSource();
  });

  it('returns 201 and persists the new user with a refresh token', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/register')
      .send({
        user: {
          email: 'new-user@example.com',
          username: 'new-user',
          password: '12345678',
        },
      })
      .expect(201);

    expect(response.body).toEqual({
      user: {
        id: expect.any(Number),
        email: 'new-user@example.com',
        username: 'new-user',
      },
      access_token: expect.any(String),
      refresh_token: expect.any(String),
    });

    const userRepository = appDataSource.getRepository(UserEntity);
    const refreshTokenRepository = appDataSource.getRepository(UserRefreshTokenEntity);

    const createdUser = await userRepository.findOne({
      where: {
        email: 'new-user@example.com',
      },
    });

    expect(createdUser).toMatchObject({
      email: 'new-user@example.com',
      username: 'new-user',
    });
    expect(createdUser?.passwordHash).not.toBe('12345678');

    const refreshTokens = await refreshTokenRepository.find({
      where: {
        userId: createdUser?.id,
      },
    });

    expect(refreshTokens).toHaveLength(1);
    expect(refreshTokens[0]?.tokenHash).toEqual(expect.any(String));
  });

  it('returns 400 when request body is invalid', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/register')
      .send({
        user: {
          email: 'invalid-email',
          username: '',
          password: '123',
        },
      })
      .expect(400);

    expect(response.body.message).toEqual(
      expect.arrayContaining([
        'user.Email must be a valid email address',
        'user.Username is required',
        'user.Password must be at least 8 characters',
      ]),
    );
  });

  it('returns Vietnamese validation messages when request body is invalid', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/register')
      .set('language', 'vi')
      .send({
        user: {
          email: 'invalid-email',
          username: '',
          password: '123',
        },
      })
      .expect(400);

    expect(response.body.message).toEqual(
      expect.arrayContaining([
        'user.Email phải là một địa chỉ email hợp lệ',
        'user.Tên người dùng là bắt buộc',
        'user.Mật khẩu phải có ít nhất 8 ký tự',
      ]),
    );
  });

  it('returns 409 when email already exists in the test database', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/register')
      .send({
        user: {
          email: 'existing-user@example.com',
          username: 'another-user',
          password: '12345678',
        },
      })
      .expect(409);

    expect(response.body.message).toBe('Email already exists');
  });

  it('returns a Vietnamese conflict message when email already exists', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/register')
      .set('language', 'vi')
      .send({
        user: {
          email: 'existing-user@example.com',
          username: 'another-user',
          password: '12345678',
        },
      })
      .expect(409);

    expect(response.body.message).toBe('Email đã tồn tại');
  });
});

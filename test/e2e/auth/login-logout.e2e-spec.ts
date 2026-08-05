import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../../../src/app.module';
import { createAppValidationPipe } from '../../../src/common/pipes/app-validation.pipe';
import { I18nMiddleware } from '../../../src/i18n/i18n.middleware';
import {
  destroyE2eDataSource,
  getAuthRepositories,
  initializeE2eDataSource,
  resetE2eDatabase,
  seedAuthUserFixture,
} from '../support/e2e-database';

describe('Auth login/logout (e2e)', () => {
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

  it('returns 200 and creates a new refresh token on successful login', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/login')
      .send({
        email: 'existing-user@example.com',
        password: '12345678',
      })
      .expect(200);

    expect(response.body).toEqual({
      user: {
        id: expect.any(Number),
        email: 'existing-user@example.com',
        username: 'existing-user',
      },
      access_token: expect.any(String),
      refresh_token: expect.any(String),
    });

    const { userRepository, refreshTokenRepository } = await getAuthRepositories();
    const existingUser = await userRepository.findOne({
      where: {
        email: 'existing-user@example.com',
      },
    });

    expect(existingUser).toBeTruthy();

    const refreshTokens = await refreshTokenRepository.find({
      where: {
        userId: existingUser?.id,
      },
    });

    expect(refreshTokens).toHaveLength(1);
    expect(refreshTokens[0]?.tokenHash).toEqual(expect.any(String));
  });

  it('returns 401 when login password is incorrect', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/login')
      .send({
        email: 'existing-user@example.com',
        password: 'wrong-password',
      })
      .expect(401);

    expect(response.body.message).toBe('Invalid email or password');

    const { userRepository, refreshTokenRepository } = await getAuthRepositories();
    const existingUser = await userRepository.findOne({
      where: {
        email: 'existing-user@example.com',
      },
    });
    const refreshTokens = await refreshTokenRepository.find({
      where: {
        userId: existingUser?.id,
      },
    });

    expect(refreshTokens).toHaveLength(0);
  });

  it('returns a Vietnamese unauthorized message when login password is incorrect', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/login')
      .set('language', 'vi')
      .send({
        email: 'existing-user@example.com',
        password: 'wrong-password',
      })
      .expect(401);

    expect(response.body.message).toBe('Email hoặc mật khẩu không hợp lệ');
  });

  it('returns 200 and revokes the current access token on logout', async () => {
    const loginResponse = await request(app.getHttpServer())
      .post('/api/login')
      .send({
        email: 'existing-user@example.com',
        password: '12345678',
      })
      .expect(200);

    const accessToken = loginResponse.body.access_token as string;

    const response = await request(app.getHttpServer())
      .post('/api/logout')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    expect(response.body).toEqual({
      message: 'success',
    });

    const { userRepository, refreshTokenRepository, accessTokenBlacklistRepository } =
      await getAuthRepositories();
    const existingUser = await userRepository.findOne({
      where: {
        email: 'existing-user@example.com',
      },
    });

    const refreshTokens = await refreshTokenRepository.find({
      where: {
        userId: existingUser?.id,
      },
    });
    const blacklistedTokens = await accessTokenBlacklistRepository.find({
      where: {
        userId: existingUser?.id,
      },
    });

    expect(refreshTokens).toHaveLength(0);
    expect(blacklistedTokens).toHaveLength(1);
    expect(blacklistedTokens[0]?.jti).toEqual(expect.any(String));
  });

  it('returns 200 and rotates refresh token successfully', async () => {
    const loginResponse = await request(app.getHttpServer())
      .post('/api/login')
      .send({
        email: 'existing-user@example.com',
        password: '12345678',
      })
      .expect(200);

    const response = await request(app.getHttpServer())
      .post('/api/refresh-token')
      .send({
        refresh_token: loginResponse.body.refresh_token,
      })
      .expect(200);

    expect(response.body).toEqual({
      user: {
        id: expect.any(Number),
        email: 'existing-user@example.com',
        username: 'existing-user',
      },
      access_token: expect.any(String),
      refresh_token: expect.any(String),
    });
    expect(response.body.refresh_token).not.toBe(loginResponse.body.refresh_token);

    const { userRepository, refreshTokenRepository } = await getAuthRepositories();
    const existingUser = await userRepository.findOne({
      where: {
        email: 'existing-user@example.com',
      },
    });
    const refreshTokens = await refreshTokenRepository.find({
      where: {
        userId: existingUser?.id,
      },
      order: {
        createdAt: 'ASC',
      },
    });

    expect(refreshTokens).toHaveLength(2);
    expect(refreshTokens[0]?.revokedAt).toBeTruthy();
    expect(refreshTokens[1]?.revokedAt).toBeNull();
  });

  it('returns 401 when reusing a revoked refresh token', async () => {
    const loginResponse = await request(app.getHttpServer())
      .post('/api/login')
      .send({
        email: 'existing-user@example.com',
        password: '12345678',
      })
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/refresh-token')
      .send({
        refresh_token: loginResponse.body.refresh_token,
      })
      .expect(200);

    const response = await request(app.getHttpServer())
      .post('/api/refresh-token')
      .send({
        refresh_token: loginResponse.body.refresh_token,
      })
      .expect(401);

    expect(response.body.message).toBe('Invalid refresh token');
  });

  it('returns 401 when logging out again with the same access token', async () => {
    const loginResponse = await request(app.getHttpServer())
      .post('/api/login')
      .send({
        email: 'existing-user@example.com',
        password: '12345678',
      })
      .expect(200);

    const accessToken = loginResponse.body.access_token as string;

    await request(app.getHttpServer())
      .post('/api/logout')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    const response = await request(app.getHttpServer())
      .post('/api/logout')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(401);

    expect(response.body.message).toBe('Unauthorized');

    const { accessTokenBlacklistRepository, userRepository } =
      await getAuthRepositories();
    const existingUser = await userRepository.findOne({
      where: {
        email: 'existing-user@example.com',
      },
    });
    const blacklistedTokens = await accessTokenBlacklistRepository.find({
      where: {
        userId: existingUser?.id,
      },
    });

    expect(blacklistedTokens).toHaveLength(1);
  });

  it('returns a Vietnamese unauthorized message when logging out without a token', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/logout')
      .set('language', 'vi')
      .expect(401);

    expect(response.body.message).toBe('Không được phép');
  });
});

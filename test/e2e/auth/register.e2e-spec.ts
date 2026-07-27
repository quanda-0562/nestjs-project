import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';
import { AuthModule } from '../../../src/auth/auth.module';
import { createAppValidationPipe } from '../../../src/common/pipes/app-validation.pipe';
import {
  AccessTokenBlacklistEntity,
  UserEntity,
  UserRefreshTokenEntity,
} from '../../../src/database/entities';
import { I18nMiddleware } from '../../../src/i18n/i18n.middleware';

describe('POST /api/register (e2e)', () => {
  let app: INestApplication;

  const userRepository = {
    findOne: jest.fn(),
    create: jest.fn((value) => value),
    save: jest.fn(),
  };

  const refreshTokenRepository = {
    create: jest.fn((value) => value),
    save: jest.fn(),
  };

  const accessTokenBlacklistRepository = {
    create: jest.fn((value) => value),
    save: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();

    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [AuthModule],
    })
      .overrideProvider(getRepositoryToken(UserEntity))
      .useValue(userRepository)
      .overrideProvider(getRepositoryToken(UserRefreshTokenEntity))
      .useValue(refreshTokenRepository)
      .overrideProvider(getRepositoryToken(AccessTokenBlacklistEntity))
      .useValue(accessTokenBlacklistRepository)
      .compile();

    app = moduleRef.createNestApplication();
    app.use((req, res, next) => new I18nMiddleware().use(req, res, next));
    app.useGlobalPipes(createAppValidationPipe());

    await app.init();
  });

  afterEach(async () => {
    if (app) {
      await app.close();
    }
  });

  it('returns 201 with user info and tokens', async () => {
    userRepository.findOne.mockResolvedValue(null);
    userRepository.save.mockImplementation(async (value) => ({
      id: 1,
      ...value,
    }));
    refreshTokenRepository.save.mockImplementation(async (value) => value);

    const response = await request(app.getHttpAdapter().getInstance())
      .post('/api/register')
      .send({
        user: {
          email: 'anhquan@gmail.com',
          username: 'anhquan',
          password: '12345678',
        },
      })
      .expect(201);

    expect(response.body).toEqual({
      user: {
        id: 1,
        email: 'anhquan@gmail.com',
        username: 'anhquan',
      },
      access_token: expect.any(String),
      refresh_token: expect.any(String),
    });
  });

  it('returns 400 when request body is invalid', async () => {
    const response = await request(app.getHttpAdapter().getInstance())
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

  it('returns 409 when email already exists', async () => {
    userRepository.findOne.mockResolvedValue({
      id: 2,
      email: 'anhquan@gmail.com',
      username: 'existing-user',
    });

    const response = await request(app.getHttpAdapter().getInstance())
      .post('/api/register')
      .send({
        user: {
          email: 'anhquan@gmail.com',
          username: 'anhquan',
          password: '12345678',
        },
      })
      .expect(409);

    expect(response.body.message).toBe('Email already exists');
  });
});

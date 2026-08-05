import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { getDataSourceToken, getRepositoryToken } from '@nestjs/typeorm';
import { compare, hash } from 'bcryptjs';
import { DataSource, DeepPartial } from 'typeorm';
import { AuthService } from '../../../src/auth/auth.service';
import { LoginRequestDto } from '../../../src/auth/dto/login.dto';
import { RegisterRequestDto } from '../../../src/auth/dto/register.dto';
import {
  AccessTokenBlacklistEntity,
  UserEntity,
  UserRefreshTokenEntity,
  UserRole,
} from '../../../src/database/entities';

type UserRepositoryMock = {
  findOne: jest.Mock<Promise<UserEntity | null>, [unknown]>;
  create: jest.Mock<UserEntity, [DeepPartial<UserEntity>]>;
  save: jest.Mock<Promise<UserEntity>, [DeepPartial<UserEntity>]>;
};

type RefreshTokenRepositoryMock = {
  create: jest.Mock<UserRefreshTokenEntity, [DeepPartial<UserRefreshTokenEntity>]>;
  save: jest.Mock<
    Promise<UserRefreshTokenEntity>,
    [DeepPartial<UserRefreshTokenEntity>]
  >;
  find: jest.Mock<Promise<UserRefreshTokenEntity[]>, [unknown]>;
  delete: jest.Mock<Promise<unknown>, [unknown]>;
};

type AccessTokenBlacklistRepositoryMock = {
  findOne: jest.Mock<Promise<AccessTokenBlacklistEntity | null>, [unknown]>;
  create: jest.Mock<AccessTokenBlacklistEntity, [DeepPartial<AccessTokenBlacklistEntity>]>;
  save: jest.Mock<
    Promise<AccessTokenBlacklistEntity>,
    [DeepPartial<AccessTokenBlacklistEntity>]
  >;
};

type DataSourceMock = {
  transaction: jest.Mock<Promise<unknown>, [(manager: {
    getRepository: (entity: unknown) => unknown;
  }) => Promise<unknown>]>;
};

describe('AuthService', () => {
  let authService: AuthService;
  let userRepository: UserRepositoryMock;
  let refreshTokenRepository: RefreshTokenRepositoryMock;
  let accessTokenBlacklistRepository: AccessTokenBlacklistRepositoryMock;
  let dataSource: DataSourceMock;

  beforeEach(async () => {
    userRepository = {
      findOne: jest.fn(),
      create: jest.fn((value) => value as UserEntity),
      save: jest.fn(),
    };

    refreshTokenRepository = {
      create: jest.fn((value) => value as UserRefreshTokenEntity),
      save: jest.fn(),
      find: jest.fn(),
      delete: jest.fn(),
    };

    accessTokenBlacklistRepository = {
      findOne: jest.fn(),
      create: jest.fn((value) => value as AccessTokenBlacklistEntity),
      save: jest.fn(),
    };

    dataSource = {
      transaction: jest.fn(async (callback) => {
        return await callback({
          getRepository: (entity) => {
            if (entity === AccessTokenBlacklistEntity) {
              return accessTokenBlacklistRepository;
            }

            if (entity === UserRefreshTokenEntity) {
              return refreshTokenRepository;
            }

            throw new Error(`Unexpected repository request: ${String(entity)}`);
          },
        });
      }),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        JwtService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, fallback: string) => {
              const values: Record<string, string> = {
                JWT_ACCESS_SECRET: 'test-access-secret',
                JWT_REFRESH_SECRET: 'test-refresh-secret',
                JWT_ACCESS_EXPIRES_IN: '15m',
                JWT_REFRESH_EXPIRES_IN: '7d',
              };

              return values[key] ?? fallback;
            }),
          },
        },
        {
          provide: getRepositoryToken(UserEntity),
          useValue: userRepository,
        },
        {
          provide: getRepositoryToken(UserRefreshTokenEntity),
          useValue: refreshTokenRepository,
        },
        {
          provide: getRepositoryToken(AccessTokenBlacklistEntity),
          useValue: accessTokenBlacklistRepository,
        },
        {
          provide: getDataSourceToken(),
          useValue: dataSource as unknown as DataSource,
        },
      ],
    }).compile();

    authService = module.get(AuthService);
  });

  it('registers a new user and stores a hashed refresh token', async () => {
    const payload: RegisterRequestDto = {
      user: {
        email: 'anhquan@gmail.com',
        username: 'anhquan',
        password: '12345678',
      },
    };

    userRepository.findOne.mockResolvedValue(null);
    userRepository.save.mockImplementation(async (value) => ({
      id: 1,
      ...value,
    } as UserEntity));
    refreshTokenRepository.save.mockImplementation(
      async (value) => value as UserRefreshTokenEntity,
    );

    const result = await authService.register(payload);

    expect(result.user).toEqual({
      id: 1,
      email: 'anhquan@gmail.com',
      username: 'anhquan',
    });
    expect(result.access_token).toEqual(expect.any(String));
    expect(result.refresh_token).toEqual(expect.any(String));
    expect(userRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'anhquan@gmail.com',
        username: 'anhquan',
        role: UserRole.USER,
      }),
    );
    expect(refreshTokenRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 1,
        expiresAt: expect.any(Date),
      }),
    );

    const refreshTokenPayload = refreshTokenRepository.create.mock.calls[0][0];
    expect(refreshTokenPayload.tokenHash).toEqual(expect.any(String));
    expect(await compare(result.refresh_token, refreshTokenPayload.tokenHash as string)).toBe(true);
  });

  it('throws conflict when email already exists', async () => {
    userRepository.findOne.mockResolvedValue({
      id: 2,
      email: 'anhquan@gmail.com',
      username: 'someone-else',
    } as UserEntity);

    await expect(
      authService.register({
        user: {
          email: 'anhquan@gmail.com',
          username: 'anhquan',
          password: '12345678',
        },
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('throws conflict when username already exists', async () => {
    userRepository.findOne.mockResolvedValue({
      id: 2,
      email: 'someone@example.com',
      username: 'anhquan',
    } as UserEntity);

    await expect(
      authService.register({
        user: {
          email: 'anhquan@gmail.com',
          username: 'anhquan',
          password: '12345678',
        },
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('logs in an existing user and stores a hashed refresh token', async () => {
    const payload: LoginRequestDto = {
      email: 'anhquan@gmail.com',
      password: '12345678',
    };
    const passwordHash = await hash(payload.password, 10);

    userRepository.findOne.mockResolvedValue({
      id: 1,
      email: payload.email,
      username: 'anhquan',
      passwordHash,
      role: UserRole.USER,
    } as UserEntity);
    refreshTokenRepository.save.mockImplementation(
      async (value) => value as UserRefreshTokenEntity,
    );

    const result = await authService.login(payload);

    expect(result.user).toEqual({
      id: 1,
      email: payload.email,
      username: 'anhquan',
    });
    expect(result.access_token).toEqual(expect.any(String));
    expect(result.refresh_token).toEqual(expect.any(String));
    expect(refreshTokenRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 1,
        tokenHash: expect.any(String),
      }),
    );
  });

  it('refreshes tokens, revokes the used refresh token, and stores a new one', async () => {
    const passwordHash = await hash('12345678', 10);

    userRepository.findOne.mockResolvedValue({
      id: 1,
      email: 'anhquan@gmail.com',
      username: 'anhquan',
      passwordHash,
      role: UserRole.USER,
    } as UserEntity);
    refreshTokenRepository.save.mockImplementation(
      async (value) => value as UserRefreshTokenEntity,
    );

    const loginResult = await authService.login({
      email: 'anhquan@gmail.com',
      password: '12345678',
    });

    const storedRefreshTokenHash = refreshTokenRepository.create.mock.calls[0]?.[0]
      .tokenHash as string;
    refreshTokenRepository.find.mockResolvedValue([
      {
        id: '1',
        userId: 1,
        tokenHash: storedRefreshTokenHash,
        expiresAt: new Date(Date.now() + 60_000),
        revokedAt: null,
        createdAt: new Date(),
        user: {} as UserEntity,
      } as UserRefreshTokenEntity,
    ]);

    const result = await authService.refreshToken(loginResult.refresh_token);

    expect(result.user).toEqual({
      id: 1,
      email: 'anhquan@gmail.com',
      username: 'anhquan',
    });
    expect(result.access_token).toEqual(expect.any(String));
    expect(result.refresh_token).toEqual(expect.any(String));
    expect(result.refresh_token).not.toBe(loginResult.refresh_token);
    expect(refreshTokenRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        id: '1',
        revokedAt: expect.any(Date),
      }),
    );
  });

  it('throws unauthorized when refresh token is invalid', async () => {
    await expect(authService.refreshToken('invalid-refresh-token')).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('throws unauthorized when login email is not found', async () => {
    userRepository.findOne.mockResolvedValue(null);

    await expect(
      authService.login({
        email: 'missing@example.com',
        password: '12345678',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('throws unauthorized when login password is incorrect', async () => {
    const passwordHash = await hash('different-password', 10);

    userRepository.findOne.mockResolvedValue({
      id: 1,
      email: 'anhquan@gmail.com',
      username: 'anhquan',
      passwordHash,
      role: UserRole.USER,
    } as UserEntity);

    await expect(
      authService.login({
        email: 'anhquan@gmail.com',
        password: '12345678',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('blacklists the current access token and deletes user refresh tokens on logout', async () => {
    const passwordHash = await hash('12345678', 10);

    userRepository.findOne.mockResolvedValue({
      id: 1,
      email: 'anhquan@gmail.com',
      username: 'anhquan',
      passwordHash,
      role: UserRole.USER,
    } as UserEntity);
    accessTokenBlacklistRepository.save.mockImplementation(
      async (value) => value as AccessTokenBlacklistEntity,
    );
    accessTokenBlacklistRepository.findOne.mockResolvedValue(null);
    refreshTokenRepository.save.mockImplementation(
      async (value) => value as UserRefreshTokenEntity,
    );
    refreshTokenRepository.delete.mockResolvedValue({ affected: 1 });
    const loginResult = await authService.login({
      email: 'anhquan@gmail.com',
      password: '12345678',
    });

    const logoutResult = await authService.logout(
      `Bearer ${loginResult.access_token}`,
    );

    expect(logoutResult).toEqual({
      message: 'success',
    });
    expect(accessTokenBlacklistRepository.create).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 1,
        jti: expect.any(String),
        expiresAt: expect.any(Date),
      }),
    );
    expect(dataSource.transaction).toHaveBeenCalledTimes(1);
    expect(refreshTokenRepository.delete).toHaveBeenCalledWith({
      userId: 1,
    });
  });

  it('throws unauthorized when logging out with an already revoked access token', async () => {
    const passwordHash = await hash('12345678', 10);

    userRepository.findOne.mockResolvedValue({
      id: 1,
      email: 'anhquan@gmail.com',
      username: 'anhquan',
      passwordHash,
      role: UserRole.USER,
    } as UserEntity);
    refreshTokenRepository.save.mockImplementation(
      async (value) => value as UserRefreshTokenEntity,
    );
    const loginResult = await authService.login({
      email: 'anhquan@gmail.com',
      password: '12345678',
    });

    accessTokenBlacklistRepository.findOne.mockResolvedValue({
      id: '1',
      userId: 1,
      jti: 'revoked-jti',
      expiresAt: new Date(),
      createdAt: new Date(),
      user: {} as UserEntity,
    } as AccessTokenBlacklistEntity);

    await expect(
      authService.logout(`Bearer ${loginResult.access_token}`),
    ).rejects.toThrow(UnauthorizedException);
    expect(accessTokenBlacklistRepository.save).not.toHaveBeenCalled();
    expect(refreshTokenRepository.delete).not.toHaveBeenCalled();
  });
});

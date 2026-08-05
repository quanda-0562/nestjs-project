import {
  ConflictException,
  Injectable,
  InternalServerErrorException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService, JwtSignOptions } from '@nestjs/jwt';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { compare, hash } from 'bcryptjs';
import { DataSource, QueryFailedError, Repository } from 'typeorm';
import { t } from '../common/utils/i18n.utils';
import {
  AccessTokenBlacklistEntity,
  UserEntity,
  UserRefreshTokenEntity,
  UserRole,
} from '../database/entities';
import { AuthTokenPayload, AuthTokens, resolveExpirationDate } from './auth.types';
import { LoginRequestDto, LoginResponseDto, LogoutResponseDto } from './dto/login.dto';
import { RegisterRequestDto, RegisterResponseDto } from './dto/register.dto';

type UniqueViolationTarget = 'email' | 'username' | null;

@Injectable()
export class AuthService {
  private readonly accessTokenSecret: string;
  private readonly refreshTokenSecret: string;
  private readonly accessTokenExpiresIn: JwtSignOptions['expiresIn'];
  private readonly refreshTokenExpiresIn: JwtSignOptions['expiresIn'];

  constructor(
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
    @InjectRepository(UserRefreshTokenEntity)
    private readonly refreshTokenRepository: Repository<UserRefreshTokenEntity>,
    @InjectRepository(AccessTokenBlacklistEntity)
    private readonly accessTokenBlacklistRepository: Repository<AccessTokenBlacklistEntity>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly jwtService: JwtService,
    configService: ConfigService,
  ) {
    this.accessTokenSecret = configService.get<string>(
      'JWT_ACCESS_SECRET',
      'change-me-access-secret',
    );
    this.refreshTokenSecret = configService.get<string>(
      'JWT_REFRESH_SECRET',
      'change-me-refresh-secret',
    );
    this.accessTokenExpiresIn = configService.get<JwtSignOptions['expiresIn']>(
      'JWT_ACCESS_EXPIRES_IN',
      '15m',
    );
    this.refreshTokenExpiresIn = configService.get<JwtSignOptions['expiresIn']>(
      'JWT_REFRESH_EXPIRES_IN',
      '7d',
    );
  }

  async register(payload: RegisterRequestDto): Promise<RegisterResponseDto> {
    const { email, username, password } = payload.user;

    await this.ensureUserDoesNotExist(email, username);

    try {
      const passwordHash = await hash(password, 10);
      const user = await this.userRepository.save(
        this.userRepository.create({
          email,
          username,
          passwordHash,
          role: UserRole.USER,
        }),
      );
      return await this.createAuthResponse(user);
    } catch (error) {
      const duplicateTarget = this.getUniqueViolationTarget(error);

      if (duplicateTarget === 'email') {
        throw new ConflictException(t('auth.emailAlreadyExists'));
      }

      if (duplicateTarget === 'username') {
        throw new ConflictException(t('auth.usernameAlreadyExists'));
      }

      throw new InternalServerErrorException(t('auth.registrationFailed'));
    }
  }

  async login(payload: LoginRequestDto): Promise<LoginResponseDto> {
    const user = await this.userRepository.findOne({
      where: {
        email: payload.email,
      },
    });

    if (!user) {
      throw new UnauthorizedException(t('auth.invalidEmailOrPassword'));
    }

    const passwordMatches = await compare(payload.password, user.passwordHash);

    if (!passwordMatches) {
      throw new UnauthorizedException(t('auth.invalidEmailOrPassword'));
    }

    return await this.createAuthResponse(user);
  }

  async refreshToken(refreshToken: string): Promise<RegisterResponseDto> {
    let payload: AuthTokenPayload;

    try {
      payload = await this.jwtService.verifyAsync<AuthTokenPayload>(refreshToken, {
        secret: this.refreshTokenSecret,
      });
    } catch {
      throw new UnauthorizedException(t('auth.invalidRefreshToken'));
    }

    const user = await this.userRepository.findOne({
      where: {
        id: payload.sub,
      },
    });

    if (!user) {
      throw new UnauthorizedException(t('auth.invalidRefreshToken'));
    }

    return await this.dataSource.transaction(async (manager) => {
      const refreshTokenRepository = manager.getRepository(UserRefreshTokenEntity);
      const storedRefreshTokens = await refreshTokenRepository.find({
        where: {
          userId: user.id,
        },
        order: {
          createdAt: 'DESC',
        },
      });

      const matchedRefreshToken = await this.findMatchingRefreshToken(
        refreshToken,
        storedRefreshTokens,
      );

      if (
        !matchedRefreshToken ||
        matchedRefreshToken.revokedAt ||
        matchedRefreshToken.expiresAt.getTime() <= Date.now()
      ) {
        throw new UnauthorizedException(t('auth.invalidRefreshToken'));
      }

      matchedRefreshToken.revokedAt = new Date();
      await refreshTokenRepository.save(matchedRefreshToken);

      return await this.createAuthResponse(user, refreshTokenRepository);
    });
  }

  async logout(authorization?: string): Promise<LogoutResponseDto> {
    const accessToken = this.extractBearerToken(authorization);

    if (!accessToken) {
      throw new UnauthorizedException(t('auth.unauthorized'));
    }

    let payload: AuthTokenPayload;

    try {
      payload = await this.jwtService.verifyAsync<AuthTokenPayload>(accessToken, {
        secret: this.accessTokenSecret,
      });
    } catch {
      throw new UnauthorizedException(t('auth.unauthorized'));
    }

    const revokedToken = await this.accessTokenBlacklistRepository.findOne({
      where: {
        jti: payload.jti,
      },
    });

    if (revokedToken) {
      throw new UnauthorizedException(t('auth.unauthorized'));
    }

    await this.dataSource.transaction(async (manager) => {
      const blacklistRepository = manager.getRepository(AccessTokenBlacklistEntity);
      const refreshTokenRepository = manager.getRepository(UserRefreshTokenEntity);

      await blacklistRepository.save(
        blacklistRepository.create({
          userId: payload.sub,
          jti: payload.jti,
          expiresAt: payload.exp
            ? new Date(payload.exp * 1000)
            : resolveExpirationDate(this.accessTokenExpiresIn),
        }),
      );
      await refreshTokenRepository.delete({
        userId: payload.sub,
      });
    });

    return {
      message: 'success',
    };
  }

  private async ensureUserDoesNotExist(
    email: string,
    username: string,
  ): Promise<void> {
    const existingUser = await this.userRepository.findOne({
      where: [{ email }, { username }],
    });

    if (!existingUser) {
      return;
    }

    if (existingUser.email === email) {
      throw new ConflictException(t('auth.emailAlreadyExists'));
    }

    throw new ConflictException(t('auth.usernameAlreadyExists'));
  }

  private async generateTokens(
    payload: AuthTokenPayload,
  ): Promise<AuthTokens> {
    const accessToken = await this.jwtService.signAsync(payload, {
      secret: this.accessTokenSecret,
      expiresIn: this.accessTokenExpiresIn,
    });
    const refreshToken = await this.jwtService.signAsync(payload, {
      secret: this.refreshTokenSecret,
      expiresIn: this.refreshTokenExpiresIn,
    });

    return {
      accessToken,
      refreshToken,
      refreshTokenExpiresAt: resolveExpirationDate(this.refreshTokenExpiresIn),
    };
  }

  private async createAuthResponse(
    user: UserEntity,
    refreshTokenRepository: Repository<UserRefreshTokenEntity> = this.refreshTokenRepository,
  ): Promise<RegisterResponseDto> {
    const tokens = await this.generateTokens({
      sub: user.id,
      jti: randomUUID(),
      email: user.email,
      username: user.username,
      role: user.role,
    });

    await refreshTokenRepository.save(
      refreshTokenRepository.create({
        userId: user.id,
        tokenHash: await hash(tokens.refreshToken, 10),
        expiresAt: tokens.refreshTokenExpiresAt,
      }),
    );

    return {
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
      },
      access_token: tokens.accessToken,
      refresh_token: tokens.refreshToken,
    };
  }

  private async findMatchingRefreshToken(
    refreshToken: string,
    storedRefreshTokens: UserRefreshTokenEntity[],
  ): Promise<UserRefreshTokenEntity | null> {
    for (const storedRefreshToken of storedRefreshTokens) {
      if (await compare(refreshToken, storedRefreshToken.tokenHash)) {
        return storedRefreshToken;
      }
    }

    return null;
  }

  private getUniqueViolationTarget(error: unknown): UniqueViolationTarget {
    if (!(error instanceof QueryFailedError)) {
      return null;
    }

    const driverError = (error as QueryFailedError & {
      driverError?: {
        code?: string;
        detail?: string;
      };
    }).driverError;

    if (driverError?.code !== '23505') {
      return null;
    }

    if (driverError.detail?.includes('(email)')) {
      return 'email';
    }

    if (driverError.detail?.includes('(username)')) {
      return 'username';
    }

    return null;
  }

  private extractBearerToken(authorization?: string): string | null {
    if (!authorization) {
      return null;
    }

    const [scheme, token] = authorization.split(' ');

    if (scheme !== 'Bearer' || !token) {
      return null;
    }

    return token;
  }
}

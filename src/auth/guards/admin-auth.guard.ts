import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import type { Request } from 'express';
import { Repository } from 'typeorm';
import { t } from '../../common/utils/i18n.utils';
import { AccessTokenBlacklistEntity, UserRole } from '../../database/entities';
import { AuthTokenPayload } from '../auth.types';

type AuthenticatedRequest = Request & {
  user?: AuthTokenPayload;
};

@Injectable()
export class AdminAuthGuard implements CanActivate {
  private readonly accessTokenSecret: string;

  constructor(
    @InjectRepository(AccessTokenBlacklistEntity)
    private readonly accessTokenBlacklistRepository: Repository<AccessTokenBlacklistEntity>,
    private readonly jwtService: JwtService,
    configService: ConfigService,
  ) {
    this.accessTokenSecret = configService.get<string>(
      'JWT_ACCESS_SECRET',
      'change-me-access-secret',
    );
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const accessToken = this.extractBearerToken(request.headers.authorization);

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

    if (payload.role !== UserRole.ADMIN) {
      throw new ForbiddenException(t('auth.forbidden'));
    }

    request.user = payload;
    return true;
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

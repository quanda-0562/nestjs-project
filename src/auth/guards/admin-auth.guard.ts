import {
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { t } from '../../common/utils/i18n.utils';
import { AccessTokenBlacklistEntity, UserRole } from '../../database/entities';
import { JwtAuthGuard, type AuthenticatedRequest } from './jwt-auth.guard';

@Injectable()
export class AdminAuthGuard extends JwtAuthGuard {
  constructor(
    @InjectRepository(AccessTokenBlacklistEntity)
    accessTokenBlacklistRepository: Repository<AccessTokenBlacklistEntity>,
    jwtService: JwtService,
    configService: ConfigService,
  ) {
    super(
      accessTokenBlacklistRepository,
      jwtService,
      configService,
    );
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    await super.canActivate(context);

    if (request.user?.role !== UserRole.ADMIN) {
      throw new ForbiddenException(t('auth.forbidden'));
    }
    return true;
  }
}

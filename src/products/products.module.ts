import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  AccessTokenBlacklistEntity,
  ProductEntity,
  ProductImageEntity,
} from '../database/entities';
import { AdminAuthGuard } from '../auth/guards/admin-auth.guard';
import { ProductsController } from './products.controller';
import { ProductsService } from './products.service';

@Module({
  imports: [
    ConfigModule,
    JwtModule.register({}),
    TypeOrmModule.forFeature([
      ProductEntity,
      ProductImageEntity,
      AccessTokenBlacklistEntity,
    ]),
  ],
  controllers: [ProductsController],
  providers: [ProductsService, AdminAuthGuard],
})
export class ProductsModule {}

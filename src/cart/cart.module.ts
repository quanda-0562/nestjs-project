import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  AccessTokenBlacklistEntity,
  CartItemEntity,
  ProductEntity,
} from '../database/entities';
import { CartController } from './cart.controller';
import { CartService } from './cart.service';

@Module({
  imports: [
    ConfigModule,
    JwtModule.register({}),
    TypeOrmModule.forFeature([
      AccessTokenBlacklistEntity,
      CartItemEntity,
      ProductEntity,
    ]),
  ],
  controllers: [CartController],
  providers: [CartService, JwtAuthGuard],
})
export class CartModule {}

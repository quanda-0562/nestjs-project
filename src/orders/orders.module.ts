import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminAuthGuard } from '../auth/guards/admin-auth.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  AccessTokenBlacklistEntity,
  CartItemEntity,
  OrderEntity,
  OrderItemEntity,
  OrderStatusHistoryEntity,
  ProductEntity,
  ProductImageEntity,
} from '../database/entities';
import { NotificationsModule } from '../notifications/notifications.module';
import { AdminOrdersController } from './admin-orders.controller';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';

@Module({
  imports: [
    ConfigModule,
    JwtModule.register({}),
    NotificationsModule,
    TypeOrmModule.forFeature([
      AccessTokenBlacklistEntity,
      CartItemEntity,
      OrderEntity,
      OrderItemEntity,
      OrderStatusHistoryEntity,
      ProductEntity,
      ProductImageEntity,
    ]),
  ],
  controllers: [OrdersController, AdminOrdersController],
  providers: [OrdersService, JwtAuthGuard, AdminAuthGuard],
})
export class OrdersModule {}

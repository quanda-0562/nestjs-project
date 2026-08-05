import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminAuthGuard } from '../auth/guards/admin-auth.guard';
import { AdminEmailJobsController } from './admin-email-jobs.controller';
import {
  AccessTokenBlacklistEntity,
  EmailJobEntity,
  OrderEntity,
  ScheduledJobLogEntity,
  UserEntity,
} from '../database/entities';
import { DailyRevenueReportScheduler } from './daily-revenue-report.scheduler';
import { EmailDeliveryService } from './email-delivery.service';
import { EmailJobsService } from './email-jobs.service';
import { EmailQueueProcessor } from './email-queue.processor';
import { EmailTemplateRendererService } from './email-template-renderer.service';
import { NotificationsService } from './notifications.service';

@Module({
  imports: [
    ConfigModule,
    JwtModule.register({}),
    TypeOrmModule.forFeature([
      AccessTokenBlacklistEntity,
      EmailJobEntity,
      OrderEntity,
      ScheduledJobLogEntity,
      UserEntity,
    ]),
  ],
  controllers: [AdminEmailJobsController],
  providers: [
    AdminAuthGuard,
    EmailJobsService,
    EmailTemplateRendererService,
    EmailDeliveryService,
    EmailQueueProcessor,
    DailyRevenueReportScheduler,
    NotificationsService,
  ],
  exports: [EmailJobsService, EmailQueueProcessor, DailyRevenueReportScheduler],
})
export class NotificationsModule {}

import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnApplicationShutdown,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager } from 'typeorm';
import {
  OrderEntity,
  OrderStatus,
  ScheduledJobKey,
  ScheduledJobLogEntity,
  ScheduledJobStatus,
} from '../database/entities';
import { EmailJobsService } from './email-jobs.service';

@Injectable()
export class DailyRevenueReportScheduler
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(DailyRevenueReportScheduler.name);
  private timeoutRef: NodeJS.Timeout | null = null;

  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly configService: ConfigService,
    private readonly emailJobsService: EmailJobsService,
  ) {}

  onApplicationBootstrap(): void {
    if (this.configService.get<string>('NODE_ENV') === 'test') {
      return;
    }

    this.scheduleNextRun();
  }

  onApplicationShutdown(): void {
    if (this.timeoutRef) {
      clearTimeout(this.timeoutRef);
      this.timeoutRef = null;
    }
  }

  async runDailyRevenueReportForDate(reportDate: string): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const scheduledJobLogRepository = manager.getRepository(ScheduledJobLogEntity);

      const existingLog = await scheduledJobLogRepository.findOne({
        where: {
          jobKey: ScheduledJobKey.DAILY_REVENUE_REPORT,
          reportDate,
        },
      });

      if (existingLog?.status === ScheduledJobStatus.SUCCESS) {
        this.logger.log(`Daily revenue report for ${reportDate} already completed`);
        return;
      }

      const startedAt = new Date();
      const jobLog =
        existingLog ??
        scheduledJobLogRepository.create({
          jobKey: ScheduledJobKey.DAILY_REVENUE_REPORT,
          reportDate,
          status: ScheduledJobStatus.RUNNING,
          startedAt,
          finishedAt: null,
          summary: null,
          errorMessage: null,
        });

      jobLog.status = ScheduledJobStatus.RUNNING;
      jobLog.startedAt = startedAt;
      jobLog.finishedAt = null;
      jobLog.errorMessage = null;
      await scheduledJobLogRepository.save(jobLog);

      try {
        const summary = await this.buildRevenueSummary(reportDate, manager);
        const recipientCount = await this.emailJobsService.enqueueDailyRevenueReport(
          reportDate,
          summary,
          manager,
        );

        jobLog.status = ScheduledJobStatus.SUCCESS;
        jobLog.finishedAt = new Date();
        jobLog.summary = {
          total_revenue: summary.totalRevenue,
          delivered_orders: summary.deliveredOrders,
          cancelled_orders: summary.cancelledOrders,
          rejected_orders: summary.rejectedOrders,
          queued_email_count: recipientCount,
        };
        await scheduledJobLogRepository.save(jobLog);
      } catch (error) {
        jobLog.status = ScheduledJobStatus.FAILED;
        jobLog.finishedAt = new Date();
        jobLog.errorMessage =
          error instanceof Error ? error.message : 'Unknown scheduler error';
        await scheduledJobLogRepository.save(jobLog);
        throw error;
      }
    });
  }

  private scheduleNextRun(): void {
    const now = new Date();
    const nextRun = new Date(now);
    nextRun.setHours(0, 30, 0, 0);

    if (nextRun <= now) {
      nextRun.setDate(nextRun.getDate() + 1);
    }

    const delay = Math.max(1000, nextRun.getTime() - now.getTime());

    this.timeoutRef = setTimeout(() => {
      void this.handleScheduledRun();
    }, delay);
  }

  private async handleScheduledRun(): Promise<void> {
    const reportDate = this.getPreviousDateString(new Date());

    try {
      await this.runDailyRevenueReportForDate(reportDate);
      this.logger.log(`Daily revenue report queued successfully for ${reportDate}`);
    } catch (error) {
      this.logger.error(
        `Daily revenue report failed for ${reportDate}`,
        error instanceof Error ? error.stack : undefined,
      );
    } finally {
      this.scheduleNextRun();
    }
  }

  private async buildRevenueSummary(
    reportDate: string,
    manager: EntityManager,
  ): Promise<{
    totalRevenue: number;
    deliveredOrders: number;
    cancelledOrders: number;
    rejectedOrders: number;
  }> {
    const orderRepository = manager.getRepository(OrderEntity);
    const start = this.createLocalDayBoundary(reportDate, 'start');
    const end = this.createLocalDayBoundary(reportDate, 'end');

    const deliveredStats = await orderRepository
      .createQueryBuilder('order')
      .select('COALESCE(SUM(order.totalAmount), 0)', 'totalRevenue')
      .addSelect('COUNT(order.id)', 'deliveredOrders')
      .where('order.status = :status', {
        status: OrderStatus.DELIVERED,
      })
      .andWhere('order.updatedAt BETWEEN :start AND :end', {
        start,
        end,
      })
      .getRawOne<{ totalRevenue: string; deliveredOrders: string }>();

    const cancelledOrders = await orderRepository
      .createQueryBuilder('order')
      .where('order.status = :status', {
        status: OrderStatus.CANCELLED,
      })
      .andWhere('order.updatedAt BETWEEN :start AND :end', {
        start,
        end,
      })
      .getCount();

    const rejectedOrders = await orderRepository
      .createQueryBuilder('order')
      .where('order.status = :status', {
        status: OrderStatus.REJECTED,
      })
      .andWhere('order.updatedAt BETWEEN :start AND :end', {
        start,
        end,
      })
      .getCount();

    return {
      totalRevenue: Number(deliveredStats?.totalRevenue ?? 0),
      deliveredOrders: Number(deliveredStats?.deliveredOrders ?? 0),
      cancelledOrders,
      rejectedOrders,
    };
  }

  private getPreviousDateString(fromDate: Date): string {
    const previousDate = new Date(fromDate);
    previousDate.setDate(previousDate.getDate() - 1);

    const year = previousDate.getFullYear();
    const month = String(previousDate.getMonth() + 1).padStart(2, '0');
    const day = String(previousDate.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  private createLocalDayBoundary(
    reportDate: string,
    boundary: 'start' | 'end',
  ): Date {
    const [year, month, day] = reportDate.split('-').map((value) => Number(value));
    const date = new Date(year, month - 1, day);

    if (boundary === 'start') {
      date.setHours(0, 0, 0, 0);
      return date;
    }

    date.setHours(23, 59, 59, 999);
    return date;
  }
}

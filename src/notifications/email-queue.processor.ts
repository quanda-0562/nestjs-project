import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnApplicationShutdown,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { EmailDeliveryService } from './email-delivery.service';
import { EmailJobEntity, EmailJobStatus } from '../database/entities';

@Injectable()
export class EmailQueueProcessor
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(EmailQueueProcessor.name);
  private timeoutRef: NodeJS.Timeout | null = null;

  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
    @InjectRepository(EmailJobEntity)
    private readonly emailJobRepository: Repository<EmailJobEntity>,
    private readonly configService: ConfigService,
    private readonly emailDeliveryService: EmailDeliveryService,
  ) {}

  onApplicationBootstrap(): void {
    if (!this.isWorkerEnabled()) {
      return;
    }

    this.scheduleNextPoll(0);
  }

  onApplicationShutdown(): void {
    if (this.timeoutRef) {
      clearTimeout(this.timeoutRef);
      this.timeoutRef = null;
    }
  }

  async processDueJobsOnce(): Promise<number> {
    const batchSize = this.getBatchSize();
    const claimedJobIds = await this.claimDueJobIds(batchSize);

    for (const jobId of claimedJobIds) {
      await this.processClaimedJob(jobId);
    }

    if (claimedJobIds.length > 0) {
      this.logger.log(`Processed ${claimedJobIds.length} email job(s)`);
    }

    return claimedJobIds.length;
  }

  private async claimDueJobIds(limit: number): Promise<string[]> {
    return await this.dataSource.transaction(async (manager) => {
      const jobRepository = manager.getRepository(EmailJobEntity);
      const jobs = await jobRepository
        .createQueryBuilder('job')
        .where('job.status = :status', {
          status: EmailJobStatus.PENDING,
        })
        .andWhere('job.scheduledAt <= :scheduledAt', {
          scheduledAt: new Date(),
        })
        .andWhere('job.retryCount < :maxRetryCount', {
          maxRetryCount: this.getMaxRetryCount(),
        })
        .orderBy('job.scheduledAt', 'ASC')
        .addOrderBy('job.id', 'ASC')
        .setLock('pessimistic_write')
        .setOnLocked('skip_locked')
        .take(limit)
        .getMany();

      if (jobs.length === 0) {
        return [];
      }

      for (const job of jobs) {
        job.status = EmailJobStatus.PROCESSING;
        job.lastError = null;
      }

      await jobRepository.save(jobs);

      return jobs.map((job) => job.id);
    });
  }

  private async processClaimedJob(jobId: string): Promise<void> {
    const job = await this.emailJobRepository.findOne({
      where: {
        id: jobId,
      },
    });

    if (!job) {
      return;
    }

    try {
      await this.emailDeliveryService.deliver(job);
      job.status = EmailJobStatus.SENT;
      job.processedAt = new Date();
      job.lastError = null;
      await this.emailJobRepository.save(job);
    } catch (error) {
      const nextRetryCount = job.retryCount + 1;
      const maxRetryCount = this.getMaxRetryCount();

      job.retryCount = nextRetryCount;
      job.lastError = error instanceof Error ? error.message : 'Unknown delivery error';
      job.status =
        nextRetryCount >= maxRetryCount
          ? EmailJobStatus.FAILED
          : EmailJobStatus.PENDING;
      job.scheduledAt =
        nextRetryCount >= maxRetryCount
          ? job.scheduledAt
          : new Date(Date.now() + this.getRetryDelayMs());
      await this.emailJobRepository.save(job);

      this.logger.error(
        `Email job ${job.id} failed on attempt ${nextRetryCount}`,
        error instanceof Error ? error.stack : undefined,
      );

      if (job.status === EmailJobStatus.PENDING) {
        this.logger.warn(
          `Email job ${job.id} rescheduled for retry at ${job.scheduledAt.toISOString()}`,
        );
      }
    }
  }

  private scheduleNextPoll(delayMs = this.getPollIntervalMs()): void {
    this.timeoutRef = setTimeout(() => {
      void this.runScheduledPoll();
    }, delayMs);
  }

  private async runScheduledPoll(): Promise<void> {
    try {
      await this.processDueJobsOnce();
    } catch (error) {
      this.logger.error(
        'Email queue polling failed',
        error instanceof Error ? error.stack : undefined,
      );
    } finally {
      this.scheduleNextPoll();
    }
  }

  private isWorkerEnabled(): boolean {
    const nodeEnv = this.configService.get<string>('NODE_ENV') ?? 'development';

    if (nodeEnv === 'test') {
      return false;
    }

    const configured = this.configService.get<string>('EMAIL_WORKER_ENABLED');
    return configured !== 'false';
  }

  private getPollIntervalMs(): number {
    return Number(this.configService.get<string>('EMAIL_POLL_INTERVAL_MS') ?? 5000);
  }

  private getBatchSize(): number {
    return Number(this.configService.get<string>('EMAIL_BATCH_SIZE') ?? 10);
  }

  private getMaxRetryCount(): number {
    return Number(this.configService.get<string>('EMAIL_MAX_RETRY_COUNT') ?? 3);
  }

  private getRetryDelayMs(): number {
    return Number(this.configService.get<string>('EMAIL_RETRY_DELAY_MS') ?? 30000);
  }
}

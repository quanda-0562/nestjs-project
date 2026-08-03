import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { t } from '../common/utils/i18n.utils';
import { EmailJobEntity, EmailJobStatus } from '../database/entities';
import { AdminEmailJobsQueryDto } from './dto/admin-email-jobs.dto';

type EmailJobListResponse = {
  data: Array<{
    id: number;
    aggregate_type: string;
    aggregate_id: number | null;
    recipient_email: string;
    template_key: string;
    status: EmailJobStatus;
    retry_count: number;
    scheduled_at: string;
    processed_at: string | null;
    created_at: string;
  }>;
  meta: {
    current_page: number;
    total_pages: number;
  };
};

type EmailJobDetailResponse = {
  id: number;
  aggregate_type: string;
  aggregate_id: number | null;
  recipient_email: string;
  template_key: string;
  payload: Record<string, unknown>;
  status: EmailJobStatus;
  retry_count: number;
  last_error: string | null;
  scheduled_at: string;
  processed_at: string | null;
  created_at: string;
};

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(EmailJobEntity)
    private readonly emailJobRepository: Repository<EmailJobEntity>,
  ) {}

  async getEmailJobs(query: AdminEmailJobsQueryDto): Promise<EmailJobListResponse> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;

    const qb = this.emailJobRepository
      .createQueryBuilder('emailJob')
      .orderBy('emailJob.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    if (query.status) {
      qb.andWhere('emailJob.status = :status', {
        status: query.status,
      });
    }

    if (query.template_key) {
      qb.andWhere('emailJob.templateKey = :templateKey', {
        templateKey: query.template_key,
      });
    }

    if (query.recipient_email) {
      qb.andWhere('emailJob.recipientEmail ILIKE :recipientEmail', {
        recipientEmail: `%${query.recipient_email}%`,
      });
    }

    const [jobs, totalItems] = await qb.getManyAndCount();

    return {
      data: jobs.map((job) => this.toEmailJobSummary(job)),
      meta: {
        current_page: page,
        total_pages: Math.max(1, Math.ceil(totalItems / limit)),
      },
    };
  }

  async getEmailJobById(jobId: string): Promise<EmailJobDetailResponse> {
    const job = await this.emailJobRepository.findOne({
      where: {
        id: jobId,
      },
    });

    if (!job) {
      throw new NotFoundException(t('notification.emailJobNotFound'));
    }

    return this.toEmailJobDetail(job);
  }

  async retryEmailJob(jobId: string): Promise<{
    message: string;
    data: {
      id: number;
      status: EmailJobStatus;
      retry_count: number;
      scheduled_at: string;
    };
  }> {
    const job = await this.emailJobRepository.findOne({
      where: {
        id: jobId,
      },
    });

    if (!job) {
      throw new NotFoundException(t('notification.emailJobNotFound'));
    }

    if (job.status !== EmailJobStatus.FAILED) {
      throw new BadRequestException(t('notification.emailJobRetryNotAllowed'));
    }

    job.status = EmailJobStatus.PENDING;
    job.retryCount = 0;
    job.lastError = null;
    job.processedAt = null;
    job.scheduledAt = new Date();
    const savedJob = await this.emailJobRepository.save(job);

    return {
      message: t('notification.emailJobRetryQueued'),
      data: {
        id: Number(savedJob.id),
        status: savedJob.status,
        retry_count: savedJob.retryCount,
        scheduled_at: savedJob.scheduledAt.toISOString(),
      },
    };
  }

  private toEmailJobSummary(job: EmailJobEntity) {
    return {
      id: Number(job.id),
      aggregate_type: job.aggregateType,
      aggregate_id: job.aggregateId ? Number(job.aggregateId) : null,
      recipient_email: job.recipientEmail,
      template_key: job.templateKey,
      status: job.status,
      retry_count: job.retryCount,
      scheduled_at: job.scheduledAt.toISOString(),
      processed_at: job.processedAt?.toISOString() ?? null,
      created_at: job.createdAt.toISOString(),
    };
  }

  private toEmailJobDetail(job: EmailJobEntity): EmailJobDetailResponse {
    return {
      ...this.toEmailJobSummary(job),
      payload: job.payload,
      last_error: job.lastError,
    };
  }
}

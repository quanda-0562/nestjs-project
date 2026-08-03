import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { NotificationsService } from '../../../src/notifications/notifications.service';
import {
  EmailAggregateType,
  EmailJobEntity,
  EmailJobStatus,
  EmailTemplateKey,
} from '../../../src/database/entities';

type QueryBuilderMock = {
  orderBy: jest.Mock<QueryBuilderMock, [string, 'ASC' | 'DESC']>;
  skip: jest.Mock<QueryBuilderMock, [number]>;
  take: jest.Mock<QueryBuilderMock, [number]>;
  andWhere: jest.Mock<QueryBuilderMock, [string, Record<string, unknown>]>;
  getManyAndCount: jest.Mock<Promise<[EmailJobEntity[], number]>, []>;
};

type EmailJobRepositoryMock = {
  createQueryBuilder: jest.Mock<QueryBuilderMock, [string]>;
  findOne: jest.Mock<Promise<EmailJobEntity | null>, [unknown]>;
  save: jest.Mock<Promise<EmailJobEntity>, [EmailJobEntity]>;
};

describe('NotificationsService', () => {
  let notificationsService: NotificationsService;
  let emailJobRepository: EmailJobRepositoryMock;
  let queryBuilder: QueryBuilderMock;

  beforeEach(async () => {
    queryBuilder = {
      orderBy: jest.fn(),
      skip: jest.fn(),
      take: jest.fn(),
      andWhere: jest.fn(),
      getManyAndCount: jest.fn(),
    };

    queryBuilder.orderBy.mockReturnValue(queryBuilder);
    queryBuilder.skip.mockReturnValue(queryBuilder);
    queryBuilder.take.mockReturnValue(queryBuilder);
    queryBuilder.andWhere.mockReturnValue(queryBuilder);

    emailJobRepository = {
      createQueryBuilder: jest.fn(() => queryBuilder),
      findOne: jest.fn(),
      save: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NotificationsService,
        {
          provide: getRepositoryToken(EmailJobEntity),
          useValue: emailJobRepository,
        },
      ],
    }).compile();

    notificationsService = module.get(NotificationsService);
  });

  it('lists email jobs with pagination and filters', async () => {
    const emailJob = createEmailJobEntity({
      id: '11',
      aggregateId: '25',
      recipientEmail: 'customer@example.com',
      templateKey: EmailTemplateKey.ORDER_CREATED,
      status: EmailJobStatus.PENDING,
      createdAt: new Date('2026-08-03T10:00:00.000Z'),
      scheduledAt: new Date('2026-08-03T10:01:00.000Z'),
    });

    queryBuilder.getManyAndCount.mockResolvedValue([[emailJob], 1]);

    const result = await notificationsService.getEmailJobs({
      page: 1,
      limit: 10,
      status: EmailJobStatus.PENDING,
      template_key: EmailTemplateKey.ORDER_CREATED,
      recipient_email: 'customer',
    });

    expect(emailJobRepository.createQueryBuilder).toHaveBeenCalledWith('emailJob');
    expect(queryBuilder.andWhere).toHaveBeenCalledWith('emailJob.status = :status', {
      status: EmailJobStatus.PENDING,
    });
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(
      'emailJob.templateKey = :templateKey',
      {
        templateKey: EmailTemplateKey.ORDER_CREATED,
      },
    );
    expect(queryBuilder.andWhere).toHaveBeenCalledWith(
      'emailJob.recipientEmail ILIKE :recipientEmail',
      {
        recipientEmail: '%customer%',
      },
    );
    expect(result).toEqual({
      data: [
        {
          id: 11,
          aggregate_type: EmailAggregateType.ORDER,
          aggregate_id: 25,
          recipient_email: 'customer@example.com',
          template_key: EmailTemplateKey.ORDER_CREATED,
          status: EmailJobStatus.PENDING,
          retry_count: 0,
          scheduled_at: '2026-08-03T10:01:00.000Z',
          processed_at: null,
          created_at: '2026-08-03T10:00:00.000Z',
        },
      ],
      meta: {
        current_page: 1,
        total_pages: 1,
      },
    });
  });

  it('returns email job detail when the job exists', async () => {
    const emailJob = createEmailJobEntity({
      id: '22',
      aggregateId: null,
      recipientEmail: 'ops@example.com',
      templateKey: EmailTemplateKey.DAILY_REVENUE_REPORT,
      status: EmailJobStatus.FAILED,
      lastError: 'SMTP timeout',
      payload: {
        subject: 'Daily revenue report',
      },
      processedAt: new Date('2026-08-03T02:00:00.000Z'),
    });

    emailJobRepository.findOne.mockResolvedValue(emailJob);

    const result = await notificationsService.getEmailJobById('22');

    expect(result).toMatchObject({
      id: 22,
      aggregate_type: EmailAggregateType.ORDER,
      aggregate_id: null,
      recipient_email: 'ops@example.com',
      template_key: EmailTemplateKey.DAILY_REVENUE_REPORT,
      status: EmailJobStatus.FAILED,
      retry_count: 0,
      last_error: 'SMTP timeout',
    });
    expect(result.payload).toEqual({
      subject: 'Daily revenue report',
    });
  });

  it('throws not found when requesting a missing email job', async () => {
    emailJobRepository.findOne.mockResolvedValue(null);

    await expect(notificationsService.getEmailJobById('404')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('requeues a failed email job for retry', async () => {
    const failedJob = createEmailJobEntity({
      id: '33',
      status: EmailJobStatus.FAILED,
      retryCount: 3,
      lastError: 'Authentication failed',
      processedAt: new Date('2026-08-03T03:00:00.000Z'),
      scheduledAt: new Date('2026-08-03T03:05:00.000Z'),
    });

    emailJobRepository.findOne.mockResolvedValue(failedJob);
    emailJobRepository.save.mockImplementation(async (value) => value);

    const result = await notificationsService.retryEmailJob('33');

    expect(emailJobRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        status: EmailJobStatus.PENDING,
        retryCount: 0,
        lastError: null,
        processedAt: null,
      }),
    );
    expect(result.message).toBe('Email job queued for retry successfully');
    expect(result.data).toMatchObject({
      id: 33,
      status: EmailJobStatus.PENDING,
      retry_count: 0,
    });
  });

  it('throws bad request when retrying a non-failed job', async () => {
    emailJobRepository.findOne.mockResolvedValue(
      createEmailJobEntity({
        id: '44',
        status: EmailJobStatus.SENT,
      }),
    );

    await expect(notificationsService.retryEmailJob('44')).rejects.toThrow(
      BadRequestException,
    );
  });
});

const createEmailJobEntity = (
  overrides: Partial<EmailJobEntity> = {},
): EmailJobEntity => {
  return {
    id: '1',
    aggregateType: EmailAggregateType.ORDER,
    aggregateId: '10',
    recipientEmail: 'test@example.com',
    templateKey: EmailTemplateKey.ORDER_CREATED,
    payload: {},
    status: EmailJobStatus.PENDING,
    retryCount: 0,
    lastError: null,
    scheduledAt: new Date('2026-08-03T01:00:00.000Z'),
    processedAt: null,
    createdAt: new Date('2026-08-03T00:00:00.000Z'),
    ...overrides,
  };
};

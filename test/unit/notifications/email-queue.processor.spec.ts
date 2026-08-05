import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { getDataSourceToken, getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { Logger } from '@nestjs/common';
import { EmailQueueProcessor } from '../../../src/notifications/email-queue.processor';
import { EmailDeliveryService } from '../../../src/notifications/email-delivery.service';
import { EmailJobEntity, EmailJobStatus } from '../../../src/database/entities';

type EmailJobRepositoryMock = {
  findOne: jest.Mock<Promise<EmailJobEntity | null>, [unknown]>;
  save: jest.Mock<Promise<EmailJobEntity>, [EmailJobEntity]>;
};

type DataSourceMock = {
  transaction: jest.Mock<Promise<string[]>, [unknown]>;
};

describe('EmailQueueProcessor', () => {
  let processor: EmailQueueProcessor;
  let emailJobRepository: EmailJobRepositoryMock;
  let emailDeliveryService: { deliver: jest.Mock<Promise<void>, [EmailJobEntity]> };
  let dataSource: DataSourceMock;
  let loggerErrorSpy: jest.SpyInstance;
  let loggerWarnSpy: jest.SpyInstance;

  beforeEach(async () => {
    loggerErrorSpy = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    loggerWarnSpy = jest.spyOn(Logger.prototype, 'warn').mockImplementation();

    emailJobRepository = {
      findOne: jest.fn(),
      save: jest.fn(async (value) => value),
    };

    emailDeliveryService = {
      deliver: jest.fn(),
    };

    dataSource = {
      transaction: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        EmailQueueProcessor,
        {
          provide: getRepositoryToken(EmailJobEntity),
          useValue: emailJobRepository,
        },
        {
          provide: getDataSourceToken(),
          useValue: dataSource as unknown as DataSource,
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) => {
              const values: Record<string, string> = {
                EMAIL_BATCH_SIZE: '10',
                EMAIL_MAX_RETRY_COUNT: '3',
                EMAIL_RETRY_DELAY_MS: '30000',
                NODE_ENV: 'development',
                EMAIL_WORKER_ENABLED: 'true',
                EMAIL_POLL_INTERVAL_MS: '5000',
              };

              return values[key];
            }),
          },
        },
        {
          provide: EmailDeliveryService,
          useValue: emailDeliveryService,
        },
      ],
    }).compile();

    processor = module.get(EmailQueueProcessor);
  });

  afterEach(() => {
    loggerErrorSpy.mockRestore();
    loggerWarnSpy.mockRestore();
  });

  it('marks claimed jobs as sent after successful delivery', async () => {
    const job = createEmailJobEntity({
      id: '12',
      status: EmailJobStatus.PROCESSING,
    });

    dataSource.transaction.mockResolvedValue(['12']);
    emailJobRepository.findOne.mockResolvedValue(job);

    const processedCount = await processor.processDueJobsOnce();

    expect(processedCount).toBe(1);
    expect(emailDeliveryService.deliver).toHaveBeenCalledWith(job);
    expect(emailJobRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        id: '12',
        status: EmailJobStatus.SENT,
        lastError: null,
        processedAt: expect.any(Date),
      }),
    );
  });

  it('reschedules a failed delivery when retry budget remains', async () => {
    const job = createEmailJobEntity({
      id: '13',
      status: EmailJobStatus.PROCESSING,
      retryCount: 0,
    });

    dataSource.transaction.mockResolvedValue(['13']);
    emailJobRepository.findOne.mockResolvedValue(job);
    emailDeliveryService.deliver.mockRejectedValue(new Error('SMTP timeout'));

    const beforeRetry = Date.now();
    await processor.processDueJobsOnce();

    const savedJob = emailJobRepository.save.mock.calls[0][0];
    expect(savedJob.status).toBe(EmailJobStatus.PENDING);
    expect(savedJob.retryCount).toBe(1);
    expect(savedJob.lastError).toBe('SMTP timeout');
    expect(savedJob.scheduledAt.getTime()).toBeGreaterThanOrEqual(beforeRetry + 29000);
  });

  it('marks a job as failed when max retry count is reached', async () => {
    const job = createEmailJobEntity({
      id: '14',
      status: EmailJobStatus.PROCESSING,
      retryCount: 2,
      scheduledAt: new Date('2026-08-03T12:00:00.000Z'),
    });

    dataSource.transaction.mockResolvedValue(['14']);
    emailJobRepository.findOne.mockResolvedValue(job);
    emailDeliveryService.deliver.mockRejectedValue(new Error('SMTP auth failed'));

    await processor.processDueJobsOnce();

    expect(emailJobRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        id: '14',
        status: EmailJobStatus.FAILED,
        retryCount: 3,
        lastError: 'SMTP auth failed',
        scheduledAt: new Date('2026-08-03T12:00:00.000Z'),
      }),
    );
  });
});

const createEmailJobEntity = (
  overrides: Partial<EmailJobEntity> = {},
): EmailJobEntity => {
  return {
    id: '1',
    aggregateType: 'order' as never,
    aggregateId: '10',
    recipientEmail: 'customer@example.com',
    templateKey: 'order_created' as never,
    payload: {
      subject: 'Test job',
      html: '<p>Test</p>',
    },
    status: EmailJobStatus.PENDING,
    retryCount: 0,
    lastError: null,
    scheduledAt: new Date('2026-08-03T10:00:00.000Z'),
    processedAt: null,
    createdAt: new Date('2026-08-03T09:00:00.000Z'),
    ...overrides,
  };
};

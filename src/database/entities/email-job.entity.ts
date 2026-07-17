import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';
import { EmailAggregateType, EmailJobStatus, EmailTemplateKey } from './database.enums';

@Entity({ name: 'email_jobs' })
@Index('idx_email_jobs_status_scheduled', ['status', 'scheduledAt'])
export class EmailJobEntity {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: string;

  @Column({ name: 'aggregate_type', type: 'enum', enum: EmailAggregateType })
  aggregateType!: EmailAggregateType;

  @Column({ name: 'aggregate_id', type: 'bigint', nullable: true })
  aggregateId!: string | null;

  @Column({ name: 'recipient_email', type: 'varchar', length: 150 })
  recipientEmail!: string;

  @Column({ name: 'template_key', type: 'enum', enum: EmailTemplateKey })
  templateKey!: EmailTemplateKey;

  @Column({ type: 'jsonb' })
  payload!: Record<string, unknown>;

  @Column({ type: 'enum', enum: EmailJobStatus, default: EmailJobStatus.PENDING })
  status!: EmailJobStatus;

  @Column({ name: 'retry_count', type: 'int', default: 0 })
  retryCount!: number;

  @Column({ name: 'last_error', type: 'text', nullable: true })
  lastError!: string | null;

  @Column({ name: 'scheduled_at', type: 'timestamp' })
  scheduledAt!: Date;

  @Column({ name: 'processed_at', type: 'timestamp', nullable: true })
  processedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamp' })
  createdAt!: Date;
}

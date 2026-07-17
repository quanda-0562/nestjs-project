import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { ScheduledJobKey, ScheduledJobStatus } from './database.enums';

@Entity({ name: 'scheduled_job_logs' })
@Unique('uq_scheduled_job_logs_job_key_report_date', ['jobKey', 'reportDate'])
@Index('idx_scheduled_job_logs_status_report_date', ['status', 'reportDate'])
export class ScheduledJobLogEntity {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: string;

  @Column({ name: 'job_key', type: 'enum', enum: ScheduledJobKey })
  jobKey!: ScheduledJobKey;

  @Column({ name: 'report_date', type: 'date' })
  reportDate!: string;

  @Column({ type: 'enum', enum: ScheduledJobStatus })
  status!: ScheduledJobStatus;

  @Column({ name: 'started_at', type: 'timestamp' })
  startedAt!: Date;

  @Column({ name: 'finished_at', type: 'timestamp', nullable: true })
  finishedAt!: Date | null;

  @Column({ type: 'jsonb', nullable: true })
  summary!: Record<string, unknown> | null;

  @Column({ name: 'error_message', type: 'text', nullable: true })
  errorMessage!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamp' })
  createdAt!: Date;
}

import { spawn } from 'node:child_process';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';
import { EmailJobEntity } from '../database/entities';

type EmailTransportMode = 'log' | 'sendmail' | 'smtp';

@Injectable()
export class EmailDeliveryService {
  private readonly logger = new Logger(EmailDeliveryService.name);
  private smtpTransporter: Transporter | null = null;

  constructor(private readonly configService: ConfigService) {}

  async deliver(job: EmailJobEntity): Promise<void> {
    const transport = this.getTransportMode();

    if (transport === 'smtp') {
      await this.sendWithSmtp(job);
      return;
    }

    if (transport === 'sendmail') {
      await this.sendWithSendmail(job);
      return;
    }

    this.logger.log(
      `Email job ${job.id} delivered via log transport to ${job.recipientEmail} using template ${job.templateKey}`,
    );
    this.logger.debug(this.buildLogPreview(job));
  }

  private getTransportMode(): EmailTransportMode {
    const configuredTransport = this.configService.get<string>('EMAIL_TRANSPORT');

    if (configuredTransport === 'smtp') {
      if (this.hasSmtpConfiguration()) {
        return 'smtp';
      }

      this.logger.warn(
        'EMAIL_TRANSPORT is set to smtp but SMTP configuration is incomplete. Falling back to log transport.',
      );
      return 'log';
    }

    if (configuredTransport === 'sendmail') {
      return 'sendmail';
    }

    return 'log';
  }

  private async sendWithSmtp(job: EmailJobEntity): Promise<void> {
    const transporter = this.getOrCreateSmtpTransporter();
    const result = await transporter.sendMail({
      from: this.configService.get<string>('EMAIL_FROM') ?? 'no-reply@example.com',
      to: job.recipientEmail,
      subject: this.extractStringPayloadField(job, 'subject') ?? 'Notification',
      html: this.extractStringPayloadField(job, 'html') ?? '',
    });

    this.logger.log(
      `Email job ${job.id} delivered via smtp to ${job.recipientEmail} (messageId: ${result.messageId})`,
    );
  }

  private async sendWithSendmail(job: EmailJobEntity): Promise<void> {
    const fromAddress =
      this.configService.get<string>('EMAIL_FROM') ?? 'no-reply@example.com';
    const subject = this.extractStringPayloadField(job, 'subject') ?? 'Notification';
    const html = this.extractStringPayloadField(job, 'html') ?? '';
    const message = [
      `From: ${fromAddress}`,
      `To: ${job.recipientEmail}`,
      `Subject: ${subject}`,
      'MIME-Version: 1.0',
      'Content-Type: text/html; charset=UTF-8',
      '',
      html,
    ].join('\n');

    await new Promise<void>((resolve, reject) => {
      const child = spawn('sendmail', ['-t']);
      let stderr = '';

      child.stderr.on('data', (chunk: Buffer) => {
        stderr += chunk.toString();
      });

      child.on('error', reject);
      child.on('close', (code) => {
        if (code === 0) {
          resolve();
          return;
        }

        reject(new Error(stderr || `sendmail exited with code ${code}`));
      });

      child.stdin.write(message);
      child.stdin.end();
    });

    this.logger.log(
      `Email job ${job.id} delivered via sendmail to ${job.recipientEmail}`,
    );
  }

  private getOrCreateSmtpTransporter(): Transporter {
    if (this.smtpTransporter) {
      return this.smtpTransporter;
    }

    this.smtpTransporter = nodemailer.createTransport({
      host: this.configService.get<string>('SMTP_HOST'),
      port: Number(this.configService.get<string>('SMTP_PORT') ?? 587),
      secure: this.configService.get<string>('SMTP_SECURE') === 'true',
      auth: this.configService.get<string>('SMTP_USER')
        ? {
            user: this.configService.get<string>('SMTP_USER'),
            pass: this.configService.get<string>('SMTP_PASS'),
          }
        : undefined,
    });

    return this.smtpTransporter;
  }

  private hasSmtpConfiguration(): boolean {
    return Boolean(
      this.configService.get<string>('SMTP_HOST') &&
        this.configService.get<string>('SMTP_PORT') &&
        this.configService.get<string>('EMAIL_FROM'),
    );
  }

  private extractStringPayloadField(
    job: EmailJobEntity,
    key: string,
  ): string | null {
    const value = job.payload[key];
    return typeof value === 'string' ? value : null;
  }

  private buildLogPreview(job: EmailJobEntity): string {
    return JSON.stringify(
      {
        job_id: Number(job.id),
        recipient_email: job.recipientEmail,
        template_key: job.templateKey,
        payload: job.payload,
      },
      null,
      2,
    );
  }
}

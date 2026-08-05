import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { t } from '../../common/utils/i18n.utils';
import { EmailJobStatus, EmailTemplateKey } from '../../database/entities';

const parseOptionalNumber = ({
  value,
}: {
  value: unknown;
}): number | undefined => {
  if (value === '' || value === undefined || value === null) {
    return undefined;
  }

  return Number(value);
};

const parseOptionalString = ({
  value,
}: {
  value: unknown;
}): string | undefined => {
  if (value === '' || value === undefined || value === null) {
    return undefined;
  }

  return String(value);
};

export class AdminEmailJobsQueryDto {
  @ApiPropertyOptional({
    example: 1,
    default: 1,
  })
  @IsOptional()
  @Transform(parseOptionalNumber)
  @IsInt({
    message: () => t('validation.invalidInteger', { field: 'page' }),
  })
  @Min(1, {
    message: () => t('validation.min', { field: 'page', min: '1' }),
  })
  page?: number = 1;

  @ApiPropertyOptional({
    example: 10,
    default: 10,
  })
  @IsOptional()
  @Transform(parseOptionalNumber)
  @IsInt({
    message: () => t('validation.invalidInteger', { field: 'limit' }),
  })
  @Min(1, {
    message: () => t('validation.min', { field: 'limit', min: '1' }),
  })
  limit?: number = 10;

  @ApiPropertyOptional({
    enum: EmailJobStatus,
    example: EmailJobStatus.FAILED,
  })
  @IsOptional()
  @Transform(parseOptionalString)
  @IsEnum(EmailJobStatus, {
    message: () =>
      t('validation.invalidEnum', {
        field: 'status',
        values: Object.values(EmailJobStatus).join(', '),
      }),
  })
  status?: EmailJobStatus;

  @ApiPropertyOptional({
    enum: EmailTemplateKey,
    example: EmailTemplateKey.ORDER_CREATED,
  })
  @IsOptional()
  @Transform(parseOptionalString)
  @IsEnum(EmailTemplateKey, {
    message: () =>
      t('validation.invalidEnum', {
        field: 'template_key',
        values: Object.values(EmailTemplateKey).join(', '),
      }),
  })
  template_key?: EmailTemplateKey;

  @ApiPropertyOptional({
    example: 'customer@example.com',
  })
  @IsOptional()
  @Transform(parseOptionalString)
  @IsString({
    message: () => t('validation.invalidString', { field: 'recipient_email' }),
  })
  recipient_email?: string;
}

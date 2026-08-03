import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
  ValidateIf,
} from 'class-validator';
import { t } from '../../common/utils/i18n.utils';
import { OrderPaymentMethod, OrderStatus } from '../../database/entities';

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

export class CreateOrderDto {
  @ApiProperty({
    example: '123 Đường A, Phường B, TP Hà Nội',
  })
  @IsNotEmpty({
    message: () => t('validation.required', { field: 'shipping_address' }),
  })
  @IsString({
    message: () =>
      t('validation.invalidString', { field: 'shipping_address' }),
  })
  shipping_address!: string;

  @ApiProperty({
    example: '0987654321',
  })
  @IsNotEmpty({
    message: () => t('validation.required', { field: 'phone_number' }),
  })
  @IsString({
    message: () => t('validation.invalidString', { field: 'phone_number' }),
  })
  phone_number!: string;

  @ApiProperty({
    enum: OrderPaymentMethod,
    example: OrderPaymentMethod.COD,
  })
  @IsNotEmpty({
    message: () => t('validation.required', { field: 'payment_method' }),
  })
  @IsEnum(OrderPaymentMethod, {
    message: () =>
      t('validation.invalidEnum', {
        field: 'payment_method',
        values: Object.values(OrderPaymentMethod).join(', '),
      }),
  })
  payment_method!: OrderPaymentMethod;
}

export class OrdersQueryDto {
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
    enum: OrderStatus,
    example: OrderStatus.PENDING,
  })
  @IsOptional()
  @Transform(parseOptionalString)
  @IsEnum(OrderStatus, {
    message: () =>
      t('validation.invalidEnum', {
        field: 'status',
        values: Object.values(OrderStatus).join(', '),
      }),
  })
  status?: OrderStatus;
}

export class CancelOrderDto {
  @ApiPropertyOptional({
    example: 'Thay đổi ý định',
  })
  @IsOptional()
  @Transform(parseOptionalString)
  @IsString({
    message: () => t('validation.invalidString', { field: 'cancel_reason' }),
  })
  cancel_reason?: string;
}

export class AdminOrdersQueryDto {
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
    enum: OrderStatus,
    example: OrderStatus.PENDING,
  })
  @IsOptional()
  @Transform(parseOptionalString)
  @IsEnum(OrderStatus, {
    message: () =>
      t('validation.invalidEnum', {
        field: 'status',
        values: Object.values(OrderStatus).join(', '),
      }),
  })
  status?: OrderStatus;

  @ApiPropertyOptional({
    example: '2026-07-01',
    description: 'Filter orders created on or after this date.',
  })
  @IsOptional()
  @Transform(parseOptionalString)
  @IsString({
    message: () => t('validation.invalidString', { field: 'date_from' }),
  })
  date_from?: string;

  @ApiPropertyOptional({
    example: '2026-07-31',
    description: 'Filter orders created on or before this date.',
  })
  @IsOptional()
  @Transform(parseOptionalString)
  @IsString({
    message: () => t('validation.invalidString', { field: 'date_to' }),
  })
  date_to?: string;
}

export class UpdateAdminOrderStatusDto {
  @ApiProperty({
    enum: [
      OrderStatus.PROCESSING,
      OrderStatus.SHIPPED,
      OrderStatus.DELIVERED,
      OrderStatus.REJECTED,
    ],
    example: OrderStatus.REJECTED,
  })
  @IsNotEmpty({
    message: () => t('validation.required', { field: 'status' }),
  })
  @IsEnum(
    [
      OrderStatus.PROCESSING,
      OrderStatus.SHIPPED,
      OrderStatus.DELIVERED,
      OrderStatus.REJECTED,
    ],
    {
      message: () =>
        t('validation.invalidEnum', {
          field: 'status',
          values: [
            OrderStatus.PROCESSING,
            OrderStatus.SHIPPED,
            OrderStatus.DELIVERED,
            OrderStatus.REJECTED,
          ].join(', '),
        }),
    },
  )
  status!: OrderStatus;

  @ApiPropertyOptional({
    example: 'Sản phẩm tạm thời hết hàng',
    description: 'Required when status is rejected.',
  })
  @ValidateIf((payload: UpdateAdminOrderStatusDto) => payload.status === OrderStatus.REJECTED)
  @IsNotEmpty({
    message: () => t('order.rejectReasonRequired'),
  })
  @IsString({
    message: () => t('validation.invalidString', { field: 'reject_reason' }),
  })
  @Transform(parseOptionalString)
  reject_reason?: string;
}

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { InvalidJsonObjectException } from '../../common/exceptions/invalid-json-object.exception';
import { t } from '../../common/utils/i18n.utils';
import { ProductStatus } from '../../database/entities';

const parseOptionalNumber = ({
  value,
}: {
  value: unknown;
}): number | undefined | null => {
  if (value === '' || value === undefined) {
    return undefined;
  }

  if (value === 'null' || value === null) {
    return null;
  }

  return Number(value);
};

const parseOptionalBoolean = ({
  value,
}: {
  value: unknown;
}): boolean | undefined => {
  if (value === '' || value === undefined || value === null) {
    return undefined;
  }

  if (typeof value === 'boolean') {
    return value;
  }

  if (value === 'true') {
    return true;
  }

  if (value === 'false') {
    return false;
  }

  return Boolean(value);
};

const parseOptionalString = ({
  value,
}: {
  value: unknown;
}): string | undefined | null => {
  if (value === undefined || value === '') {
    return undefined;
  }

  if (value === 'null' || value === null) {
    return null;
  }

  return String(value);
};

const parseOptionalObject = ({
  value,
}: {
  value: unknown;
}): Record<string, unknown> | undefined | null => {
  if (value === '' || value === undefined) {
    return undefined;
  }

  if (value === 'null' || value === null) {
    return null;
  }

  if (typeof value === 'string') {
    try {
      return JSON.parse(value) as Record<string, unknown>;
    } catch {
      throw new InvalidJsonObjectException();
    }
  }

  return value as Record<string, unknown>;
};

export class CreateAdminProductDto {
  @ApiProperty({
    example: 'Tai nghe Bluetooth Sony WH-1000XM5',
  })
  @IsNotEmpty({
    message: () => t('validation.required', { field: 'name' }),
  })
  @IsString({
    message: () => t('validation.invalidString', { field: 'name' }),
  })
  name!: string;

  @ApiPropertyOptional({
    example: 'tai-nghe-bluetooth-sony-wh-1000xm5',
  })
  @IsOptional()
  @Transform(parseOptionalString)
  @IsString({
    message: () => t('validation.invalidString', { field: 'slug' }),
  })
  slug?: string;

  @ApiPropertyOptional({
    example: 'Tai nghe chống ồn chủ động không dây cao cấp từ Sony...',
  })
  @IsOptional()
  @Transform(parseOptionalString)
  @IsString({
    message: () => t('validation.invalidString', { field: 'description' }),
  })
  description?: string | null;

  @ApiProperty({
    example: 7500000,
  })
  @Transform(parseOptionalNumber)
  @IsNotEmpty({
    message: () => t('validation.required', { field: 'price' }),
  })
  @IsNumber(
    { maxDecimalPlaces: 2 },
    {
      message: () => t('validation.invalidNumber', { field: 'price' }),
    },
  )
  @Min(0.01, {
    message: () => t('validation.min', { field: 'price', min: '0.01' }),
  })
  price!: number;

  @ApiPropertyOptional({
    example: 8500000,
  })
  @IsOptional()
  @Transform(parseOptionalNumber)
  @IsNumber(
    { maxDecimalPlaces: 2 },
    {
      message: () => t('validation.invalidNumber', { field: 'original_price' }),
    },
  )
  @Min(0, {
    message: () => t('validation.min', { field: 'original_price', min: '0' }),
  })
  original_price?: number | null;

  @ApiProperty({
    example: 50,
  })
  @Transform(parseOptionalNumber)
  @IsNotEmpty({
    message: () => t('validation.required', { field: 'stock_quantity' }),
  })
  @IsInt({
    message: () => t('validation.invalidInteger', { field: 'stock_quantity' }),
  })
  @Min(0, {
    message: () => t('validation.min', { field: 'stock_quantity', min: '0' }),
  })
  stock_quantity!: number;

  @ApiPropertyOptional({
    example: {
      warranty: '12 tháng',
    },
  })
  @IsOptional()
  @Transform(parseOptionalObject)
  @IsObject({
    message: () => t('validation.invalidObject', { field: 'attributes' }),
  })
  attributes?: Record<string, unknown> | null;

  @ApiPropertyOptional({
    enum: ProductStatus,
    example: ProductStatus.ACTIVE,
  })
  @IsOptional()
  @Transform(parseOptionalString)
  @IsEnum(ProductStatus, {
    message: () =>
      t('validation.invalidEnum', {
        field: 'status',
        values: Object.values(ProductStatus).join(', '),
      }),
  })
  status?: ProductStatus;

  @ApiPropertyOptional({
    example: false,
  })
  @IsOptional()
  @Transform(parseOptionalBoolean)
  @IsBoolean({
    message: () => t('validation.invalidBoolean', { field: 'is_featured' }),
  })
  is_featured?: boolean;

  /**
   * Multer handles uploaded files separately, but Swagger multipart requests can
   * still include the field name in the parsed body. Keep it optional so the
   * validation whitelist does not reject valid file-upload requests.
   */
  @IsOptional()
  images?: unknown;
}

export class UpdateAdminProductDto {
  @ApiPropertyOptional({
    example: 'Tai nghe Bluetooth Sony WH-1000XM5 Gen 2',
  })
  @IsOptional()
  @Transform(parseOptionalString)
  @IsString({
    message: () => t('validation.invalidString', { field: 'name' }),
  })
  name?: string;

  @ApiPropertyOptional({
    example: 'tai-nghe-bluetooth-sony-wh-1000xm5-gen-2',
  })
  @IsOptional()
  @Transform(parseOptionalString)
  @IsString({
    message: () => t('validation.invalidString', { field: 'slug' }),
  })
  slug?: string;

  @ApiPropertyOptional({
    example: 'Mô tả mới cho sản phẩm',
  })
  @IsOptional()
  @Transform(parseOptionalString)
  @IsString({
    message: () => t('validation.invalidString', { field: 'description' }),
  })
  description?: string | null;

  @ApiPropertyOptional({
    example: 7900000,
  })
  @IsOptional()
  @Transform(parseOptionalNumber)
  @IsNumber(
    { maxDecimalPlaces: 2 },
    {
      message: () => t('validation.invalidNumber', { field: 'price' }),
    },
  )
  @Min(0.01, {
    message: () => t('validation.min', { field: 'price', min: '0.01' }),
  })
  price?: number;

  @ApiPropertyOptional({
    example: 8900000,
  })
  @IsOptional()
  @Transform(parseOptionalNumber)
  @IsNumber(
    { maxDecimalPlaces: 2 },
    {
      message: () => t('validation.invalidNumber', { field: 'original_price' }),
    },
  )
  @Min(0, {
    message: () => t('validation.min', { field: 'original_price', min: '0' }),
  })
  original_price?: number | null;

  @ApiPropertyOptional({
    example: 48,
  })
  @IsOptional()
  @Transform(parseOptionalNumber)
  @IsInt({
    message: () => t('validation.invalidInteger', { field: 'stock_quantity' }),
  })
  @Min(0, {
    message: () => t('validation.min', { field: 'stock_quantity', min: '0' }),
  })
  stock_quantity?: number;

  @ApiPropertyOptional({
    example: {
      warranty: '24 tháng',
    },
  })
  @IsOptional()
  @Transform(parseOptionalObject)
  @IsObject({
    message: () => t('validation.invalidObject', { field: 'attributes' }),
  })
  attributes?: Record<string, unknown> | null;

  @ApiPropertyOptional({
    enum: ProductStatus,
    example: ProductStatus.ACTIVE,
  })
  @IsOptional()
  @Transform(parseOptionalString)
  @IsEnum(ProductStatus, {
    message: () =>
      t('validation.invalidEnum', {
        field: 'status',
        values: Object.values(ProductStatus).join(', '),
      }),
  })
  status?: ProductStatus;

  @ApiPropertyOptional({
    example: false,
  })
  @IsOptional()
  @Transform(parseOptionalBoolean)
  @IsBoolean({
    message: () => t('validation.invalidBoolean', { field: 'is_featured' }),
  })
  is_featured?: boolean;

  /**
   * Multer handles uploaded files separately, but Swagger multipart requests can
   * still include the field name in the parsed body. Keep it optional so the
   * validation whitelist does not reject valid file-upload requests.
   */
  @IsOptional()
  images?: unknown;
}

export class AdminProductListQueryDto {
  @ApiPropertyOptional({
    example: 1,
    default: 1,
  })
  @IsOptional()
  @Type(() => Number)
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
  @Type(() => Number)
  @IsInt({
    message: () => t('validation.invalidInteger', { field: 'limit' }),
  })
  @Min(1, {
    message: () => t('validation.min', { field: 'limit', min: '1' }),
  })
  limit?: number = 10;

  @ApiPropertyOptional({
    example: 'sony',
  })
  @IsOptional()
  @IsString({
    message: () => t('validation.invalidString', { field: 'keyword' }),
  })
  keyword?: string;

  @ApiPropertyOptional({
    enum: ProductStatus,
  })
  @IsOptional()
  @IsEnum(ProductStatus, {
    message: () =>
      t('validation.invalidEnum', {
        field: 'status',
        values: Object.values(ProductStatus).join(', '),
      }),
  })
  status?: ProductStatus;

  @ApiPropertyOptional({
    example: true,
  })
  @IsOptional()
  @Transform(parseOptionalBoolean)
  @IsBoolean({
    message: () => t('validation.invalidBoolean', { field: 'include_deleted' }),
  })
  include_deleted?: boolean;
}

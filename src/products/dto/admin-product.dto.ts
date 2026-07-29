import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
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
    return JSON.parse(value) as Record<string, unknown>;
  }

  return value as Record<string, unknown>;
};

export class CreateAdminProductDto {
  @ApiProperty({
    example: 'Tai nghe Bluetooth Sony WH-1000XM5',
  })
  @IsString()
  name!: string;

  @ApiPropertyOptional({
    example: 'tai-nghe-bluetooth-sony-wh-1000xm5',
  })
  @IsOptional()
  @Transform(parseOptionalString)
  @IsString()
  slug?: string;

  @ApiPropertyOptional({
    example: 'Tai nghe chống ồn chủ động không dây cao cấp từ Sony...',
  })
  @IsOptional()
  @Transform(parseOptionalString)
  @IsString()
  description?: string | null;

  @ApiProperty({
    example: 7500000,
  })
  @Transform(parseOptionalNumber)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  price!: number;

  @ApiPropertyOptional({
    example: 8500000,
  })
  @IsOptional()
  @Transform(parseOptionalNumber)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  original_price?: number | null;

  @ApiProperty({
    example: 50,
  })
  @Transform(parseOptionalNumber)
  @IsInt()
  @Min(0)
  stock_quantity!: number;

  @ApiPropertyOptional({
    example: {
      warranty: '12 tháng',
    },
  })
  @IsOptional()
  @Transform(parseOptionalObject)
  @IsObject()
  attributes?: Record<string, unknown> | null;

  @ApiPropertyOptional({
    enum: ProductStatus,
    example: ProductStatus.ACTIVE,
  })
  @IsOptional()
  @Transform(parseOptionalString)
  @IsEnum(ProductStatus)
  status?: ProductStatus;

  @ApiPropertyOptional({
    example: false,
  })
  @IsOptional()
  @Transform(parseOptionalBoolean)
  @IsBoolean()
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
  @IsString()
  name?: string;

  @ApiPropertyOptional({
    example: 'tai-nghe-bluetooth-sony-wh-1000xm5-gen-2',
  })
  @IsOptional()
  @Transform(parseOptionalString)
  @IsString()
  slug?: string;

  @ApiPropertyOptional({
    example: 'Mô tả mới cho sản phẩm',
  })
  @IsOptional()
  @Transform(parseOptionalString)
  @IsString()
  description?: string | null;

  @ApiPropertyOptional({
    example: 7900000,
  })
  @IsOptional()
  @Transform(parseOptionalNumber)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  price?: number;

  @ApiPropertyOptional({
    example: 8900000,
  })
  @IsOptional()
  @Transform(parseOptionalNumber)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  original_price?: number | null;

  @ApiPropertyOptional({
    example: 48,
  })
  @IsOptional()
  @Transform(parseOptionalNumber)
  @IsInt()
  @Min(0)
  stock_quantity?: number;

  @ApiPropertyOptional({
    example: {
      warranty: '24 tháng',
    },
  })
  @IsOptional()
  @Transform(parseOptionalObject)
  @IsObject()
  attributes?: Record<string, unknown> | null;

  @ApiPropertyOptional({
    enum: ProductStatus,
    example: ProductStatus.ACTIVE,
  })
  @IsOptional()
  @Transform(parseOptionalString)
  @IsEnum(ProductStatus)
  status?: ProductStatus;

  @ApiPropertyOptional({
    example: false,
  })
  @IsOptional()
  @Transform(parseOptionalBoolean)
  @IsBoolean()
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
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({
    example: 10,
    default: 10,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number = 10;

  @ApiPropertyOptional({
    example: 'sony',
  })
  @IsOptional()
  @IsString()
  keyword?: string;

  @ApiPropertyOptional({
    enum: ProductStatus,
  })
  @IsOptional()
  @IsEnum(ProductStatus)
  status?: ProductStatus;

  @ApiPropertyOptional({
    example: true,
  })
  @IsOptional()
  @Transform(parseOptionalBoolean)
  @IsBoolean()
  include_deleted?: boolean;
}

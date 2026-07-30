import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from 'class-validator';
import { t } from '../../common/utils/i18n.utils';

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

export enum ProductListSortBy {
  NEWEST = 'newest',
  PRICE_ASC = 'price_asc',
  PRICE_DESC = 'price_desc',
}

export class FeaturedProductsQueryDto {
  @ApiPropertyOptional({
    example: 8,
    default: 8,
  })
  @IsOptional()
  @Transform(parseOptionalNumber)
  @IsInt({
    message: () => t('validation.invalidInteger', { field: 'limit' }),
  })
  @Min(1, {
    message: () => t('validation.min', { field: 'limit', min: '1' }),
  })
  limit?: number = 8;
}

export class PublicProductsQueryDto {
  @ApiPropertyOptional({
    example: 'tai nghe',
  })
  @IsOptional()
  @Transform(parseOptionalString)
  @IsString({
    message: () => t('validation.invalidString', { field: 'keyword' }),
  })
  keyword?: string;

  @ApiPropertyOptional({
    example: 1000000,
  })
  @IsOptional()
  @Transform(parseOptionalNumber)
  @IsNumber(
    { maxDecimalPlaces: 2 },
    {
      message: () => t('validation.invalidNumber', { field: 'min_price' }),
    },
  )
  @Min(0, {
    message: () => t('validation.min', { field: 'min_price', min: '0' }),
  })
  min_price?: number;

  @ApiPropertyOptional({
    example: 5000000,
  })
  @IsOptional()
  @Transform(parseOptionalNumber)
  @IsNumber(
    { maxDecimalPlaces: 2 },
    {
      message: () => t('validation.invalidNumber', { field: 'max_price' }),
    },
  )
  @Min(0, {
    message: () => t('validation.min', { field: 'max_price', min: '0' }),
  })
  max_price?: number;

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
    enum: ProductListSortBy,
    default: ProductListSortBy.NEWEST,
  })
  @IsOptional()
  @Transform(parseOptionalString)
  @IsEnum(ProductListSortBy, {
    message: () =>
      t('validation.invalidEnum', {
        field: 'sort_by',
        values: Object.values(ProductListSortBy).join(', '),
      }),
  })
  sort_by?: ProductListSortBy = ProductListSortBy.NEWEST;
}

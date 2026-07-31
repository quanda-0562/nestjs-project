import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsNotEmpty, Min } from 'class-validator';
import { t } from '../../common/utils/i18n.utils';

const parseRequiredNumber = ({
  value,
}: {
  value: unknown;
}): number | undefined => {
  if (value === '' || value === undefined || value === null) {
    return undefined;
  }

  return Number(value);
};

export class AddCartItemDto {
  @ApiProperty({
    example: 1024,
  })
  @Transform(parseRequiredNumber)
  @IsNotEmpty({
    message: () => t('validation.required', { field: 'product_id' }),
  })
  @IsInt({
    message: () => t('validation.invalidInteger', { field: 'product_id' }),
  })
  @Min(1, {
    message: () => t('validation.min', { field: 'product_id', min: '1' }),
  })
  product_id!: number;

  @ApiProperty({
    example: 1,
  })
  @Transform(parseRequiredNumber)
  @IsNotEmpty({
    message: () => t('validation.required', { field: 'quantity' }),
  })
  @IsInt({
    message: () => t('validation.invalidInteger', { field: 'quantity' }),
  })
  @Min(1, {
    message: () => t('validation.min', { field: 'quantity', min: '1' }),
  })
  quantity!: number;
}

export class UpdateCartItemDto {
  @ApiProperty({
    example: 2,
  })
  @Transform(parseRequiredNumber)
  @IsNotEmpty({
    message: () => t('validation.required', { field: 'quantity' }),
  })
  @IsInt({
    message: () => t('validation.invalidInteger', { field: 'quantity' }),
  })
  @Min(1, {
    message: () => t('validation.min', { field: 'quantity', min: '1' }),
  })
  quantity!: number;
}

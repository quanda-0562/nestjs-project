import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEmail, IsNotEmpty, MinLength, ValidateNested } from 'class-validator';
import { t } from '../../common/utils/i18n.utils';

export class RegisterUserDto {
  @ApiProperty({
    example: 'anhquan@gmail.com',
  })
  @IsNotEmpty({
    message: () => t('auth.emailRequired'),
  })
  @IsEmail(
    {},
    {
      message: () => t('auth.invalidEmail'),
    },
  )
  email!: string;

  @ApiProperty({
    example: 'anhquan',
  })
  @IsNotEmpty({
    message: () => t('auth.usernameRequired'),
  })
  username!: string;

  @ApiProperty({
    example: '12345678',
    minLength: 8,
  })
  @IsNotEmpty({
    message: () => t('auth.passwordRequired'),
  })
  @MinLength(8, {
    message: () => t('auth.passwordTooShort'),
  })
  password!: string;
}

export class RegisterRequestDto {
  @ApiProperty({
    type: RegisterUserDto,
  })
  @IsNotEmpty({
    message: () => t('auth.userPayloadRequired'),
  })
  @ValidateNested()
  @Type(() => RegisterUserDto)
  user!: RegisterUserDto;
}

export class RegisteredUserDto {
  @ApiProperty({
    example: 1,
  })
  id!: number;

  @ApiProperty({
    example: 'anhquan@gmail.com',
  })
  email!: string;

  @ApiProperty({
    example: 'anhquan',
  })
  username!: string;
}

export class RegisterResponseDto {
  @ApiProperty({
    type: RegisteredUserDto,
  })
  user!: RegisteredUserDto;

  @ApiProperty({
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  access_token!: string;

  @ApiProperty({
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  })
  refresh_token!: string;
}

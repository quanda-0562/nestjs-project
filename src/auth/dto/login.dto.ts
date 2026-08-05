import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsNotEmpty, MinLength } from 'class-validator';
import { t } from '../../common/utils/i18n.utils';
import { RegisterResponseDto } from './register.dto';

export class LoginRequestDto {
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

export class LogoutResponseDto {
  @ApiProperty({
    example: 'success',
  })
  message!: string;
}

export class RefreshTokenRequestDto {
  @ApiProperty({
    example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.refresh.token',
  })
  @IsNotEmpty({
    message: () => t('auth.refreshTokenRequired'),
  })
  refresh_token!: string;
}

export { RegisterResponseDto as LoginResponseDto };
export { RegisterResponseDto as RefreshTokenResponseDto };

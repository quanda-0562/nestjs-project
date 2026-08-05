import { Body, Controller, HttpCode, HttpStatus, Post, Req } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { AuthService } from './auth.service';
import {
  LoginRequestDto,
  LoginResponseDto,
  LogoutResponseDto,
  RefreshTokenRequestDto,
  RefreshTokenResponseDto,
} from './dto/login.dto';
import { RegisterRequestDto, RegisterResponseDto } from './dto/register.dto';

@ApiTags('Auth')
@Controller('api')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Register a new account' })
  @ApiCreatedResponse({
    description: 'Account created successfully with JWT access and refresh tokens.',
    type: RegisterResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Missing required fields or invalid request format.',
  })
  @ApiConflictResponse({
    description: 'Email or username already exists.',
  })
  register(@Body() payload: RegisterRequestDto): Promise<RegisterResponseDto> {
    return this.authService.register(payload);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Login with email and password' })
  @ApiOkResponse({
    description: 'Login successful with JWT access and refresh tokens.',
    type: RegisterResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Missing required fields or invalid request format.',
  })
  @ApiUnauthorizedResponse({
    description: 'Email or password is incorrect.',
  })
  login(@Body() payload: LoginRequestDto): Promise<LoginResponseDto> {
    return this.authService.login(payload);
  }

  @Post('refresh-token')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Refresh access token using a valid refresh token' })
  @ApiOkResponse({
    description: 'New JWT access and refresh tokens issued successfully.',
    type: RegisterResponseDto,
  })
  @ApiBadRequestResponse({
    description: 'Missing refresh token or invalid request format.',
  })
  @ApiUnauthorizedResponse({
    description: 'Refresh token is invalid, expired, or already revoked.',
  })
  refreshToken(
    @Body() payload: RefreshTokenRequestDto,
  ): Promise<RefreshTokenResponseDto> {
    return this.authService.refreshToken(payload.refresh_token);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Logout the current user session' })
  @ApiBearerAuth('access-token')
  @ApiOkResponse({
    description: 'Logout successful and current token revoked.',
    type: LogoutResponseDto,
  })
  @ApiUnauthorizedResponse({
    description: 'Missing or invalid access token.',
  })
  logout(@Req() request: Request): Promise<LogoutResponseDto> {
    return this.authService.logout(request.headers.authorization);
  }
}

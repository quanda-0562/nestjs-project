import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AuthController } from '../../../src/auth/auth.controller';
import { AuthService } from '../../../src/auth/auth.service';
import { LoginRequestDto, LogoutResponseDto } from '../../../src/auth/dto/login.dto';
import {
  RegisterRequestDto,
  RegisterResponseDto,
} from '../../../src/auth/dto/register.dto';
import { createAppValidationPipe } from '../../../src/common/pipes/app-validation.pipe';
import { runWithRequestLanguage } from '../../../src/i18n/request-language.context';

describe('AuthController integration', () => {
  let authController: AuthController;
  let authService: jest.Mocked<Pick<AuthService, 'register' | 'login' | 'logout'>>;

  beforeEach(async () => {
    authService = {
      register: jest.fn(),
      login: jest.fn(),
      logout: jest.fn(),
    };

    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        {
          provide: AuthService,
          useValue: authService,
        },
      ],
    }).compile();

    authController = moduleFixture.get(AuthController);
  });

  it('accepts a valid register payload and forwards it to the service', async () => {
    const payload = await validatePayload({
      user: {
        email: 'anhquan@gmail.com',
        username: 'anhquan',
        password: '12345678',
      },
    });
    const response: RegisterResponseDto = {
      user: {
        id: 1,
        email: 'anhquan@gmail.com',
        username: 'anhquan',
      },
      access_token: 'access-token',
      refresh_token: 'refresh-token',
    };

    authService.register.mockResolvedValue(response);

    await expect(authController.register(payload)).resolves.toEqual(response);
    expect(authService.register).toHaveBeenCalledWith(payload);
  });

  it('rejects invalid payloads with English validation messages by default', async () => {
    await expect(
      validatePayload({
        user: {
          email: 'invalid-email',
          username: '',
          password: '123',
        },
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      validatePayload({
        user: {
          email: 'invalid-email',
          username: '',
          password: '123',
        },
      }),
    ).rejects.toMatchObject({
      response: {
        message: expect.arrayContaining([
          'user.Email must be a valid email address',
          'user.Username is required',
          'user.Password must be at least 8 characters',
        ]),
      },
    });
  });

  it('returns Vietnamese validation messages when request language is vi', async () => {
    await expect(
      runWithLanguage('vi', () =>
        validatePayload({
          user: {
            email: 'invalid-email',
            username: '',
            password: '123',
          },
        }),
      ),
    ).rejects.toMatchObject({
      response: {
        message: expect.arrayContaining([
          'user.Email phải là một địa chỉ email hợp lệ',
          'user.Tên người dùng là bắt buộc',
          'user.Mật khẩu phải có ít nhất 8 ký tự',
        ]),
      },
    });
  });

  it('accepts a valid login payload and forwards it to the service', async () => {
    const payload = await validatePayload(
      {
        email: 'anhquan@gmail.com',
        password: '12345678',
      },
      LoginRequestDto,
    );
    const response: RegisterResponseDto = {
      user: {
        id: 1,
        email: 'anhquan@gmail.com',
        username: 'anhquan',
      },
      access_token: 'access-token',
      refresh_token: 'refresh-token',
    };

    authService.login.mockResolvedValue(response);

    await expect(authController.login(payload)).resolves.toEqual(response);
    expect(authService.login).toHaveBeenCalledWith(payload);
  });

  it('rejects invalid login payloads with English validation messages', async () => {
    await expect(
      validatePayload(
        {
          email: 'invalid-email',
          password: '123',
        },
        LoginRequestDto,
      ),
    ).rejects.toMatchObject({
      response: {
        message: expect.arrayContaining([
          'Email must be a valid email address',
          'Password must be at least 8 characters',
        ]),
      },
    });
  });

  it('forwards the authorization header to logout service', async () => {
    const response: LogoutResponseDto = {
      message: 'success',
    };

    authService.logout.mockResolvedValue(response);

    await expect(
      authController.logout({
        headers: {
          authorization: 'Bearer access-token',
        },
      } as never),
    ).resolves.toEqual(response);
    expect(authService.logout).toHaveBeenCalledWith('Bearer access-token');
  });
});

const validatePayload = async (
  payload: Record<string, unknown>,
  metatype: typeof RegisterRequestDto | typeof LoginRequestDto = RegisterRequestDto,
): Promise<RegisterRequestDto | LoginRequestDto> => {
  return (await createAppValidationPipe().transform(payload, {
    type: 'body',
    metatype,
  })) as RegisterRequestDto | LoginRequestDto;
};

const runWithLanguage = async <T>(
  language: string,
  callback: () => Promise<T>,
): Promise<T> => {
  return await new Promise<T>((resolve, reject) => {
    runWithRequestLanguage(language, () => {
      callback().then(resolve).catch(reject);
    });
  });
};

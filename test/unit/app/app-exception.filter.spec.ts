import {
  ArgumentsHost,
  BadRequestException,
  HttpStatus,
} from '@nestjs/common';
import { MulterError } from 'multer';
import { AppExceptionFilter } from '../../../src/common/filters/app-exception.filter';

type MockResponse = {
  status: jest.Mock<MockResponse, [number]>;
  json: jest.Mock<void, [unknown]>;
};

type MockRequest = {
  language?: string;
};

const createHost = (
  request: MockRequest,
  response: MockResponse,
): ArgumentsHost =>
  ({
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => response,
    }),
  }) as ArgumentsHost;

describe('AppExceptionFilter', () => {
  let filter: AppExceptionFilter;
  let response: MockResponse;

  beforeEach(() => {
    filter = new AppExceptionFilter();
    response = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
  });

  it('returns a localized message for Multer upload errors', () => {
    const host = createHost(
      {
        language: 'vi',
      },
      response,
    );

    filter.catch(new MulterError('LIMIT_FILE_SIZE'), host);

    expect(response.status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(response.json).toHaveBeenCalledWith({
      statusCode: HttpStatus.BAD_REQUEST,
      error: 'Bad Request',
      message: 'Chỉ chấp nhận ảnh JPG hoặc PNG, dung lượng tối đa 5MB',
    });
  });

  it('formats and preserves localized validation messages from HttpException arrays', () => {
    const host = createHost(
      {
        language: 'en',
      },
      response,
    );

    filter.catch(
      new BadRequestException([
        'stock_quantity must not be less than 0',
        'limit must be an integer number',
      ]),
      host,
    );

    expect(response.status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
    expect(response.json).toHaveBeenCalledWith({
      statusCode: HttpStatus.BAD_REQUEST,
      error: 'Bad Request',
      message: [
        'stock_quantity must not be less than 0',
        'limit must be an integer number',
      ],
    });
  });

  it('returns a localized fallback 500 response for unexpected errors', () => {
    const host = createHost(
      {
        language: 'vi',
      },
      response,
    );

    filter.catch(new Error('unexpected failure'), host);

    expect(response.status).toHaveBeenCalledWith(
      HttpStatus.INTERNAL_SERVER_ERROR,
    );
    expect(response.json).toHaveBeenCalledWith({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      error: 'Internal Server Error',
      message: 'Lỗi máy chủ nội bộ',
    });
  });
});

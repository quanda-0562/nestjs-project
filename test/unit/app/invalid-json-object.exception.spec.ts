import { HttpStatus } from '@nestjs/common';
import { InvalidJsonObjectException } from '../../../src/common/exceptions/invalid-json-object.exception';

describe('InvalidJsonObjectException', () => {
  it('returns a bad request response with the localized default message', () => {
    const exception = new InvalidJsonObjectException();

    expect(exception.getStatus()).toBe(HttpStatus.BAD_REQUEST);
    expect(exception.getResponse()).toEqual({
      message: 'Invalid JSON object format',
      error: 'Bad Request',
      statusCode: HttpStatus.BAD_REQUEST,
    });
  });
});

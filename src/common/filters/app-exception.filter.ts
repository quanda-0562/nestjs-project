import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { STATUS_CODES } from 'node:http';
import type { Request, Response } from 'express';
import { MulterError } from 'multer';
import { getI18n } from '../../i18n';

type LocalizedRequest = Request & {
  language?: string;
};

type ExceptionResponseBody = {
  message?: string | string[];
  error?: string;
  statusCode?: number;
};

@Catch()
export class AppExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<LocalizedRequest>();
    const i18n = getI18n(request.language);
    const status = this.resolveStatus(exception);
    const normalized = this.normalizeException(exception, status, i18n.t);

    response.status(status).json({
      statusCode: status,
      error: normalized.error,
      message: normalized.message,
    });
  }

  private resolveStatus(exception: unknown): number {
    if (exception instanceof HttpException) {
      return exception.getStatus();
    }

    if (exception instanceof MulterError) {
      return HttpStatus.BAD_REQUEST;
    }

    return HttpStatus.INTERNAL_SERVER_ERROR;
  }

  private normalizeException(
    exception: unknown,
    status: number,
    translate: (key: string, options?: Record<string, string | number>) => string,
  ): Required<ExceptionResponseBody> {
    if (exception instanceof MulterError) {
      return {
        error: this.resolveErrorLabel(status),
        message: translate('product.invalidImageFile'),
        statusCode: status,
      };
    }

    if (exception instanceof HttpException) {
      const exceptionResponse = exception.getResponse();
      const body =
        typeof exceptionResponse === 'string'
          ? { message: exceptionResponse }
          : (exceptionResponse as ExceptionResponseBody);

      return {
        error: body.error ?? this.resolveErrorLabel(status),
        message: this.translateMessage(body.message, translate),
        statusCode: body.statusCode ?? status,
      };
    }

    return {
      error: this.resolveErrorLabel(status),
      message: translate('common.internalServerError'),
      statusCode: status,
    };
  }

  private translateMessage(
    message: string | string[] | undefined,
    translate: (key: string, options?: Record<string, string | number>) => string,
  ): string | string[] {
    if (Array.isArray(message)) {
      return message.map((item) => this.translateValidationMessage(item, translate));
    }

    if (typeof message === 'string') {
      return this.translateValidationMessage(message, translate);
    }

    return translate('common.error');
  }

  private translateValidationMessage(
    message: string,
    translate: (key: string, options?: Record<string, string | number>) => string,
  ): string {
    const trimmedMessage = message.trim();

    const translators: Array<{
      pattern: RegExp;
      map: (matches: RegExpMatchArray) => string;
    }> = [
      {
        pattern: /^(.+) must not be less than (.+)$/u,
        map: (matches) =>
          translate('validation.min', {
            field: matches[1] ?? '',
            min: matches[2] ?? '',
          }),
      },
      {
        pattern: /^(.+) must be a number conforming to the specified constraints$/u,
        map: (matches) =>
          translate('validation.invalidNumber', {
            field: matches[1] ?? '',
          }),
      },
      {
        pattern: /^(.+) must be an integer number$/u,
        map: (matches) =>
          translate('validation.invalidInteger', {
            field: matches[1] ?? '',
          }),
      },
      {
        pattern: /^(.+) must be one of the following values: (.+)$/u,
        map: (matches) =>
          translate('validation.invalidEnum', {
            field: matches[1] ?? '',
            values: matches[2] ?? '',
          }),
      },
      {
        pattern: /^(.+) must be a string$/u,
        map: (matches) =>
          translate('validation.invalidString', {
            field: matches[1] ?? '',
          }),
      },
      {
        pattern: /^(.+) must be a boolean value$/u,
        map: (matches) =>
          translate('validation.invalidBoolean', {
            field: matches[1] ?? '',
          }),
      },
      {
        pattern: /^(.+) must be an object$/u,
        map: (matches) =>
          translate('validation.invalidObject', {
            field: matches[1] ?? '',
          }),
      },
      {
        pattern: /^(.+) should not exist$/u,
        map: (matches) =>
          translate('validation.notAllowed', {
            field: matches[1] ?? '',
          }),
      },
      {
        pattern: /^(.+) should not be empty$/u,
        map: (matches) =>
          translate('validation.required', {
            field: matches[1] ?? '',
          }),
      },
    ];

    for (const translator of translators) {
      const matches = trimmedMessage.match(translator.pattern);

      if (matches) {
        return translator.map(matches);
      }
    }

    return trimmedMessage;
  }

  private resolveErrorLabel(status: number): string {
    return STATUS_CODES[status] ?? 'Error';
  }
}

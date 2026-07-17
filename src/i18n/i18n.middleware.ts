import { Injectable, NestMiddleware } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';
import {
  resolveLanguage,
  type SupportedLanguage,
} from './i18n.config';
import { runWithRequestLanguage } from './request-language.context';

type LocalizedRequest = Request & {
  language?: SupportedLanguage;
};

@Injectable()
export class I18nMiddleware implements NestMiddleware {
  use(request: LocalizedRequest, _response: Response, next: NextFunction): void {
    const queryLanguage =
      this.readQueryValue(request.query.lang) ?? this.readQueryValue(request.query.lng);
    const headerLanguage =
      this.readHeaderValue(request.headers.language) ??
      this.readHeaderValue(request.headers['accept-language']);
    const language = resolveLanguage(queryLanguage ?? headerLanguage);

    request.language = language;
    // Bind the resolved language to the current async chain so services can translate
    // without manually threading the locale through every method call.
    runWithRequestLanguage(language, next);
  }

  private readQueryValue(value: unknown): string | undefined {
    if (typeof value === 'string') {
      return value;
    }

    if (Array.isArray(value)) {
      const firstValue = value[0];
      return typeof firstValue === 'string' ? firstValue : undefined;
    }

    return undefined;
  }

  private readHeaderValue(value: string | string[] | undefined): string | undefined {
    if (typeof value === 'string') {
      return value;
    }

    return value?.[0];
  }
}

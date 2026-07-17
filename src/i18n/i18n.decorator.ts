import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { getI18n } from './i18n.config';

export const I18n = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    return getI18n(request.language);
  },
);

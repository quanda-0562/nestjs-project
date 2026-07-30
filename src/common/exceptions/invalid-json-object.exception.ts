import { BadRequestException } from '@nestjs/common';
import { t } from '../utils/i18n.utils';

/**
 * Use a dedicated exception for request fields that expect a JSON object so the
 * global exception filter does not need to guess whether a SyntaxError came
 * from client input or from server-side code.
 */
export class InvalidJsonObjectException extends BadRequestException {
  constructor() {
    super(t('validation.invalidJsonObject'));
  }
}

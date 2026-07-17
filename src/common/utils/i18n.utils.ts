import { getI18n } from '../../i18n/i18n.config';
import type { TranslateOptions } from '../../i18n';

/**
 * Translate a key using the current i18n context.
 * @param key - Translation key (e.g., 'auth.passwordTooShort')
 * @param options - Optional interpolation options
 * @returns Translated string
 */
export const t = (key: string, options?: TranslateOptions): string => {
  const i18n = getI18n();
  const translated = i18n.t(key, options);

  if (typeof translated === 'string' && translated.length > 0) {
    return translated;
  }

  return options?.defaultValue ?? key;
};

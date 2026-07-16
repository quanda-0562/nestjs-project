import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { getRequestLanguage } from './request-language.context';

export const SUPPORTED_LANGUAGES = ['en', 'vi'] as const;
export type SupportedLanguage = (typeof SUPPORTED_LANGUAGES)[number];

type TranslationMap = {
  [key: string]: TranslationValue;
};

type TranslationValue = string | TranslationMap;

export type TranslateOptions = Record<string, string | number | boolean | undefined> & {
  defaultValue?: string;
  lang?: string;
};

export type I18nContext = {
  lang: SupportedLanguage;
  t: (key: string, options?: TranslateOptions) => string;
};

const DEFAULT_LANGUAGE: SupportedLanguage = 'en';

let translations: Record<SupportedLanguage, TranslationValue> | null = null;

const getLocalesDirectory = (): string => {
  // Prefer built assets in production, then fall back to source files for local dev/tests.
  const distPath = path.join(process.cwd(), 'dist', 'i18n', 'locales');
  if (existsSync(distPath)) {
    return distPath;
  }

  const distSourcePath = path.join(process.cwd(), 'dist', 'src', 'i18n', 'locales');
  if (existsSync(distSourcePath)) {
    return distSourcePath;
  }

  return path.join(process.cwd(), 'src', 'i18n', 'locales');
};

const loadTranslations = (): Record<SupportedLanguage, TranslationValue> => {
  if (translations) {
    return translations;
  }

  const localesDirectory = getLocalesDirectory();

  translations = SUPPORTED_LANGUAGES.reduce(
    (accumulator, language) => {
      const localeFile = path.join(localesDirectory, `${language}.json`);
      accumulator[language] = JSON.parse(
        readFileSync(localeFile, 'utf8'),
      ) as TranslationValue;

      return accumulator;
    },
    {} as Record<SupportedLanguage, TranslationValue>,
  );

  return translations;
};

const isSupportedLanguage = (language: string): language is SupportedLanguage => {
  return SUPPORTED_LANGUAGES.includes(language as SupportedLanguage);
};

export const resolveLanguage = (input?: string): SupportedLanguage => {
  if (!input) {
    return DEFAULT_LANGUAGE;
  }

  // Accept values like "vi-VN" or "vi,en;q=0.9" and reduce them to a supported base locale.
  const normalizedLanguage = input.toLowerCase().split(',')[0]?.trim() ?? '';
  const baseLanguage = normalizedLanguage.split('-')[0] ?? normalizedLanguage;

  if (isSupportedLanguage(normalizedLanguage)) {
    return normalizedLanguage;
  }

  if (isSupportedLanguage(baseLanguage)) {
    return baseLanguage;
  }

  return DEFAULT_LANGUAGE;
};

const getTranslationValue = (
  key: string,
  language: SupportedLanguage,
): TranslationValue | undefined => {
  const dictionary = loadTranslations()[language];

  // Support dotted keys such as "auth.loginSuccess".
  return key.split('.').reduce<TranslationValue | undefined>((currentValue, segment) => {
    if (!currentValue || typeof currentValue === 'string') {
      return undefined;
    }

    return currentValue[segment];
  }, dictionary);
};

const interpolate = (template: string, options: TranslateOptions = {}): string => {
  // Replace placeholders like {{name}} with runtime values from the caller.
  return template.replace(/\{\{(\w+)\}\}/g, (_, token: string) => {
    const value = options[token];
    return value === undefined ? `{{${token}}}` : String(value);
  });
};

export const getI18n = (language?: string): I18nContext => {
  const lang = resolveLanguage(language ?? getRequestLanguage());

  return {
    lang,
    t: (key: string, options?: TranslateOptions) => {
      const targetLanguage = resolveLanguage(options?.lang ?? lang);
      const translated = getTranslationValue(key, targetLanguage);

      if (typeof translated === 'string') {
        return interpolate(translated, options);
      }

      return options?.defaultValue ?? key;
    },
  };
};

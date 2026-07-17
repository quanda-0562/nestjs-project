import { getI18n, resolveLanguage } from '../../../src/i18n';
import { runWithRequestLanguage } from '../../../src/i18n/request-language.context';

describe('i18n config', () => {
  it('resolves supported languages and falls back to English', () => {
    expect(resolveLanguage('vi')).toBe('vi');
    expect(resolveLanguage('vi-VN')).toBe('vi');
    expect(resolveLanguage('fr')).toBe('en');
    expect(resolveLanguage()).toBe('en');
  });

  it('translates nested keys in Vietnamese', () => {
    expect(getI18n('vi').t('auth.loginSuccess')).toBe('Đăng nhập thành công');
  });

  it('supports interpolation values', () => {
    expect(getI18n('en').t('hello', { name: 'Quan' })).toBe('Hello Quan');
    expect(getI18n('vi').t('hello', { name: 'Quan' })).toBe('Xin chào Quan');
  });

  it('returns defaultValue when key is missing', () => {
    expect(
      getI18n('vi').t('missing.translation.key', { defaultValue: 'Fallback message' }),
    ).toBe('Fallback message');
  });

  it('uses request language from async context when no language is provided', () => {
    let translated = '';

    runWithRequestLanguage('vi', () => {
      translated = getI18n().t('welcome');
    });

    expect(translated).toBe('Chào mừng đến NestJS');
  });
});

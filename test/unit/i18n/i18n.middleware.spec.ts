import { I18nMiddleware } from '../../../src/i18n/i18n.middleware';

describe('I18nMiddleware', () => {
  let middleware: I18nMiddleware;

  beforeEach(() => {
    middleware = new I18nMiddleware();
  });

  it('prefers lang query over headers', () => {
    const request = {
      query: { lang: 'vi' },
      headers: { language: 'en' },
    } as never;

    middleware.use(request, {} as never, () => {
      expect((request as { language?: string }).language).toBe('vi');
    });
  });

  it('supports lng query arrays', () => {
    const request = {
      query: { lng: ['vi', 'en'] },
      headers: {},
    } as never;

    middleware.use(request, {} as never, () => {
      expect((request as { language?: string }).language).toBe('vi');
    });
  });

  it('supports accept-language header and normalizes locales', () => {
    const request = {
      query: {},
      headers: { 'accept-language': 'vi-VN,vi;q=0.9,en;q=0.8' },
    } as never;

    middleware.use(request, {} as never, () => {
      expect((request as { language?: string }).language).toBe('vi');
    });
  });

  it('falls back to English for unsupported languages', () => {
    const request = {
      query: {},
      headers: { language: 'jp' },
    } as never;

    middleware.use(request, {} as never, () => {
      expect((request as { language?: string }).language).toBe('en');
    });
  });
});

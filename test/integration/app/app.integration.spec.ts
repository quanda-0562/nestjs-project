import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from '../../../src/app.controller';
import { AppService } from '../../../src/app.service';
import { I18nMiddleware } from '../../../src/i18n/i18n.middleware';

describe('AppController integration', () => {
  let appController: AppController;
  let i18nMiddleware: I18nMiddleware;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService],
    }).compile();

    appController = moduleFixture.get(AppController);
    i18nMiddleware = new I18nMiddleware();
  });

  it('returns English by default', async () => {
    const response = await executeRequest({});
    expect(response).toBe('Welcome to NestJS');
  });

  it('supports Vietnamese via query string', async () => {
    const response = await executeRequest({ query: { lang: 'vi' } });
    expect(response).toBe('Chào mừng đến NestJS');
  });

  it('supports Vietnamese via language header', async () => {
    const response = await executeRequest({ headers: { language: 'vi' } });
    expect(response).toBe('Chào mừng đến NestJS');
  });

  const executeRequest = async ({
    query = {},
    headers = {},
  }: {
    query?: Record<string, unknown>;
    headers?: Record<string, string>;
  }): Promise<string> => {
    const request = { query, headers } as {
      query: Record<string, unknown>;
      headers: Record<string, string>;
      language?: string;
    };

    return await new Promise<string>((resolve, reject) => {
      try {
        i18nMiddleware.use(request as never, {} as never, () => {
          resolve(appController.getHello());
        });
      } catch (error) {
        reject(error);
      }
    });
  };
});

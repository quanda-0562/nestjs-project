import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from '../../../src/app.controller';
import { AppService } from '../../../src/app.service';
import { runWithRequestLanguage } from '../../../src/i18n/request-language.context';

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('root', () => {
    it('should return English translation by default', () => {
      expect(appController.getHello()).toBe('Welcome to NestJS');
    });

    it('should return Vietnamese translation when lang is vi', () => {
      runWithRequestLanguage('vi', () => {
        expect(appController.getHello()).toBe('Chào mừng đến NestJS');
      });
    });
  });
});

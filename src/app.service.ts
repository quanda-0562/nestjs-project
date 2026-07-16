import { Injectable } from '@nestjs/common';
import { t } from './common/utils/i18n.utils';

@Injectable()
export class AppService {
  getHello(): string {
    return t('welcome');
  }
}

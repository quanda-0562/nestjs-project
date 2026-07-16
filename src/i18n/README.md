# i18n Guide

## Muc tieu

Du an hien tai ho tro 2 ngon ngu:

- `en`
- `vi`

Neu request khong gui ngon ngu hoac gui gia tri khong hop le, he thong se fallback ve `en`.

## Cac file chinh

- `src/i18n/locales/en.json`: ban dich tieng Anh
- `src/i18n/locales/vi.json`: ban dich tieng Viet
- `src/i18n/i18n.config.ts`: load locale, resolve language, translate key
- `src/i18n/i18n.middleware.ts`: doc ngon ngu tu request va dua vao request context
- `src/i18n/request-language.context.ts`: luu language theo tung request bang `AsyncLocalStorage`
- `src/common/utils/i18n.utils.ts`: helper `t()` de service dung lai

## Luong hoat dong

1. Middleware doc ngon ngu tu query hoac header
2. Middleware gan `request.language`
3. Middleware dua language vao async request context
4. Service goi `t('translation.key')`
5. `getI18n()` tu lay language hien tai tu request context va tra ve ban dich phu hop

## Thu tu uu tien ngon ngu

He thong resolve language theo thu tu:

1. Query `lang`
2. Query `lng`
3. Header `language`
4. Header `accept-language`
5. Fallback `en`

## Cach dung

### Trong service

```ts
import { Injectable } from '@nestjs/common';
import { t } from '../common/utils/i18n.utils';

@Injectable()
export class AppService {
  getHello(): string {
    return t('welcome');
  }
}
```

### Dung interpolation

```ts
t('hello', { name: 'Quan' });
```

Ket qua:

- `en`: `Hello Quan`
- `vi`: `Xin chao Quan`

### Dung nested key

```ts
t('auth.loginSuccess');
```

## Goi API voi ngon ngu khac nhau

### Mac dinh

```bash
curl http://localhost:3000
```

### Query string

```bash
curl "http://localhost:3000?lang=vi"
curl "http://localhost:3000?lng=vi"
```

### Header language

```bash
curl -H "language: vi" http://localhost:3000
```

### Header accept-language

```bash
curl -H "accept-language: vi-VN,vi;q=0.9" http://localhost:3000
```

## Them ngon ngu moi

1. Tao file locale moi trong `src/i18n/locales/`
2. Them ma ngon ngu vao `SUPPORTED_LANGUAGES` trong `src/i18n/i18n.config.ts`
3. Them day du translation key cho ngon ngu moi

Vi du:

```ts
export const SUPPORTED_LANGUAGES = ['en', 'vi', 'ja'] as const;
```

## Build production

Locale JSON duoc copy vao `dist/i18n/locales/` thong qua cau hinh asset trong `nest-cli.json`, nen app van doc duoc ban dich sau khi build.

# Swagger Guide

## Truy cap

Swagger UI duoc mount tai:

```bash
http://localhost:3000/docs
```

## Cac file chinh

- `src/swagger/swagger.config.ts`: noi khai bao `setupSwagger(app)`
- `src/main.ts`: goi `setupSwagger(app)` khi bootstrap

## Cau hinh hien tai

- Title: `NestJS Project API`
- Version: `1.0.0`
- Tag mac dinh: `App`
- Swagger path: `/docs`
- Bearer auth scheme: `access-token`

## Luong setup

1. `main.ts` tao Nest app
2. `main.ts` goi `setupSwagger(app)`
3. `setupSwagger()` tao OpenAPI document
4. Swagger UI duoc expose qua `/docs`
5. Nut `Authorize` se gan access token cho cac endpoint co `@ApiBearerAuth()`

## Endpoint hien tai

### `GET /`

Tra ve welcome message theo ngon ngu duoc resolve tu request.

Co the test nhanh tren Swagger UI bang cach:

1. Mo `http://localhost:3000/docs`
2. Chon endpoint `GET /`
3. Bam `Try it out`
4. Them header `language: vi` neu muon test tieng Viet

## Ghi chu

- Swagger dang document route va response co san trong controller
- De test API can dang nhap, bam `Authorize` va chi nhap: `<access_token>`
- Swagger UI se tu dong gui header: `Authorization: Bearer <access_token>`
- Neu du an them DTO, auth hoac custom header, co the mo rong them bang `@ApiProperty()`, `@ApiBearerAuth()`, `@ApiHeader()` va cac decorator khac cua `@nestjs/swagger`

# NestJS Project

NestJS backend with:

- PostgreSQL
- TypeORM
- generated migrations
- local seed data
- i18n (`en`, `vi`)
- Swagger

## Prerequisites

- Node.js
- PostgreSQL local
- database user matching `.env`

## Environment

Copy and adjust:

```bash
cp .env.example .env
```

Current database env keys:

```env
DATABASE_HOST=localhost
DATABASE_PORT=5432
DATABASE_USER=postgres
DATABASE_PASSWORD=
DATABASE_NAME=nestjs_project
```

## Install

```bash
npm install
```

## Run App

```bash
npm run start:dev
```

Swagger:

```bash
http://localhost:3000/docs
```

## Database

Generate migration from entities:

```bash
npm run migration:generate --name=YourMigrationName
```

Run pending migrations:

```bash
npm run migration:run
```

Show migration status:

```bash
npm run migration:show
```

Revert last migration:

```bash
npm run migration:revert
```

Seed sample data:

```bash
npm run db:seed
```

Seed data role convention:
- `admin@example.com`: `role = 0` (`admin`)
- `alice@example.com`, `bob@example.com`: `role = 1` (`user`)

Reset local database:

This drops and recreates the `public` schema, then runs migrations and seed again.

```bash
npm run db:reset
```

## Testing

```bash
npm run test
npm run test:integration
npm run test:e2e
```

## Project Notes

- TypeORM runtime config: `src/database/database.config.ts`
- Shared DB options: `src/database/database.shared.ts`
- CLI data source: `src/database/data-source.ts`
- Migrations: `src/database/migrations`
- Seed script: `scripts/seed-db.ts`
- Reset script: `scripts/reset-db.ts`

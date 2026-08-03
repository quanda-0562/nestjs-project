# NestJS Project

NestJS backend with:

- PostgreSQL
- TypeORM
- generated migrations
- local seed data
- i18n (`en`, `vi`)
- Swagger
- email job queue
- daily revenue report scheduler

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

Email queue env keys:

```env
EMAIL_WORKER_ENABLED=true
EMAIL_TRANSPORT=log
EMAIL_FROM=no-reply@nestjs-project.local
EMAIL_BRAND_NAME=NestJS Shop
EMAIL_SUPPORT_EMAIL=support@nestjs-shop.local
EMAIL_POLL_INTERVAL_MS=5000
EMAIL_BATCH_SIZE=10
EMAIL_MAX_RETRY_COUNT=3
EMAIL_RETRY_DELAY_MS=30000
```

SMTP env keys when sending real emails:

```env
EMAIL_TRANSPORT=smtp
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-smtp-username
SMTP_PASS=your-smtp-password
EMAIL_FROM=no-reply@your-domain.com
```

Gmail SMTP example:

```env
EMAIL_TRANSPORT=smtp
EMAIL_FROM=your-email@gmail.com
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-16-digit-app-password
```

Gmail notes:
- You should use a Google App Password, not your normal Gmail password.
- Google states App Passwords require 2-Step Verification to be enabled on the Google account.
- Google also documents `smtp.gmail.com` with port `587` for TLS or `465` for SSL. If you switch to port `465`, set `SMTP_SECURE=true`.
- For Google Workspace accounts, sign-in methods that use only username/password are increasingly restricted; App Passwords or a more secure sign-in flow may be required.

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

Process due email jobs once:

```bash
npm run email:process
```

Send one real SMTP test email through the existing queue worker:

```bash
npm run email:test
```

Send all 4 current email templates to a specific recipient:

```bash
TEST_EMAIL_RECIPIENT=someone@example.com npm run email:showcase
```

Test email notes:
- `TEST_EMAIL_RECIPIENT` is optional. If omitted, the script falls back to `SMTP_USER`, then `EMAIL_FROM`.
- The script creates one `email_jobs` record, runs the queue processor once, and prints the final job status.
- This is the fastest way to verify your Gmail SMTP setup end-to-end.

Template showcase notes:
- `email:showcase` sends 4 emails, one for each current template:
  - `order_created`
  - `order_processing`
  - `order_rejected`
  - `daily_revenue_report`
- The recommended way to choose the recipient is to set `TEST_EMAIL_RECIPIENT` inline before the command.
- If `TEST_EMAIL_RECIPIENT` is omitted, the script falls back to `SMTP_USER`, then `EMAIL_FROM`.
- Example for the current project setup:

```bash
TEST_EMAIL_RECIPIENT=example@gmail.com npm run email:showcase
```

Notes:
- `EMAIL_TRANSPORT=log`: only logs and marks jobs as sent, useful for local development.
- `EMAIL_TRANSPORT=smtp`: sends real emails through your SMTP server using `nodemailer`.
- `EMAIL_TRANSPORT=sendmail`: uses the local `sendmail` binary if your machine/server provides it.
- `EMAIL_BRAND_NAME` and `EMAIL_SUPPORT_EMAIL` are used by the email templates so business wording does not stay hardcoded in source.

## Email Operations

Admin email job monitoring endpoints:

- `GET /api/admin/email-jobs`
- `GET /api/admin/email-jobs/:jobId`
- `POST /api/admin/email-jobs/:jobId/retry`

Supported admin monitoring use cases:

- list email jobs with filters by `status`, `template_key`, `recipient_email`
- inspect full payload and latest error for a specific job
- requeue a failed job for delivery retry

Worker behavior:

- the email worker polls due jobs based on `EMAIL_POLL_INTERVAL_MS`
- failed deliveries are rescheduled until `EMAIL_MAX_RETRY_COUNT` is reached
- once retry limit is hit, the job remains `failed` until an admin retries it manually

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
- Email queue service and worker: `src/notifications`
- Daily report scheduler runs at `00:30` every day and queues report emails for admin users

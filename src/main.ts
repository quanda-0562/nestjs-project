import express from 'express';
import { mkdirSync } from 'fs';
import { join } from 'path';
import { createAppValidationPipe } from './common/pipes/app-validation.pipe';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { setupSwagger } from './swagger/swagger.config';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const uploadsDirectory = join(process.cwd(), 'uploads');

  mkdirSync(uploadsDirectory, {
    recursive: true,
  });

  // Expose uploaded product images so API responses can return reusable URLs.
  app.use('/uploads', express.static(uploadsDirectory));
  app.useGlobalPipes(createAppValidationPipe());
  setupSwagger(app);

  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();

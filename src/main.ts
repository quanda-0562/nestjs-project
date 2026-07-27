import { createAppValidationPipe } from './common/pipes/app-validation.pipe';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { setupSwagger } from './swagger/swagger.config';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.useGlobalPipes(createAppValidationPipe());
  setupSwagger(app);

  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();

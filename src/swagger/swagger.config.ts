import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export const setupSwagger = (app: INestApplication): void => {
  // Keep Swagger bootstrapping isolated so main.ts stays focused on app startup.
  const config = new DocumentBuilder()
    .setTitle('NestJS Project API')
    .setDescription('API documentation for the NestJS project.')
    .setVersion('1.0.0')
    .addTag('App', 'Application endpoints')
    .build();

  const document = SwaggerModule.createDocument(app, config);

  SwaggerModule.setup('api', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
    },
  });
};

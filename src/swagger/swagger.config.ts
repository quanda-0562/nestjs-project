import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

export const setupSwagger = (app: INestApplication): void => {
  // Keep Swagger bootstrapping isolated so main.ts stays focused on app startup.
  const config = new DocumentBuilder()
    .setTitle('NestJS Project API')
    .setDescription('API documentation for the NestJS project.')
    .setVersion('1.0.0')
    .addTag('App', 'Application endpoints')
    .addTag('Auth', 'Authentication endpoints')
    .addTag('Products', 'Public product catalog endpoints')
    .addTag('Admin Products', 'Admin product management endpoints')
    .addTag('Orders', 'Authenticated user order endpoints')
    .addTag('Admin Orders', 'Admin order management endpoints')
    .addTag('Admin Email Jobs', 'Admin email queue monitoring endpoints')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Paste only the raw access token here. Swagger UI will send it as Authorization: Bearer <access_token>.',
      },
      'access-token',
    )
    .build();

  const document = SwaggerModule.createDocument(app, config);

  SwaggerModule.setup('docs', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
    },
  });
};

import { ValidationPipe } from '@nestjs/common';

/**
 * Centralize request validation so runtime and tests use the same behavior.
 */
export const createAppValidationPipe = (): ValidationPipe =>
  new ValidationPipe({
    whitelist: true,
    transform: true,
    forbidNonWhitelisted: true,
  });

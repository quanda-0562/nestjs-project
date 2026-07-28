import { BadRequestException } from '@nestjs/common';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import { mkdirSync, unlinkSync } from 'fs';
import type { Request } from 'express';
import { t } from '../common/utils/i18n.utils';

type UploadedProductFile = {
  originalname: string;
  mimetype: string;
};

export const PRODUCT_UPLOAD_DIRECTORY = join(
  process.cwd(),
  'uploads',
  'products',
);

export const PRODUCT_UPLOAD_PUBLIC_PREFIX = '/uploads/products';
export const PRODUCT_IMAGE_MAX_SIZE = 5 * 1024 * 1024;

const ALLOWED_IMAGE_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png']);
const ALLOWED_IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png']);

/**
 * Ensure the local upload folder exists before Multer writes product images.
 */
export const ensureProductUploadDirectory = (): void => {
  mkdirSync(PRODUCT_UPLOAD_DIRECTORY, {
    recursive: true,
  });
};

/**
 * Generate a stable public path for a stored product image file.
 */
export const buildProductImagePublicPath = (filename: string): string =>
  `${PRODUCT_UPLOAD_PUBLIC_PREFIX}/${filename}`;

/**
 * Convert a relative product image path to an absolute URL for API responses.
 */
export const buildProductImageAbsoluteUrl = (
  request: Request,
  imagePath: string,
): string => {
  if (/^https?:\/\//i.test(imagePath)) {
    return imagePath;
  }

  const protocol =
    (request.headers['x-forwarded-proto'] as string | undefined)?.split(',')[0] ||
    request.protocol;
  const host = request.get('host');

  if (!host) {
    return imagePath;
  }

  return `${protocol}://${host}${imagePath}`;
};

/**
 * Map a public image path back to its local absolute path for file cleanup.
 */
export const resolveProductImageDiskPath = (
  imagePath: string,
): string | null => {
  if (!imagePath.startsWith(PRODUCT_UPLOAD_PUBLIC_PREFIX)) {
    return null;
  }

  const filename = imagePath.replace(`${PRODUCT_UPLOAD_PUBLIC_PREFIX}/`, '');

  if (!filename) {
    return null;
  }

  return join(PRODUCT_UPLOAD_DIRECTORY, filename);
};

/**
 * Delete a list of local product image files and ignore missing-file errors.
 */
export const deleteProductImageFiles = (imagePaths: string[]): void => {
  for (const imagePath of imagePaths) {
    const diskPath = resolveProductImageDiskPath(imagePath);

    if (!diskPath) {
      continue;
    }

    try {
      unlinkSync(diskPath);
    } catch {
      continue;
    }
  }
};

export const productImageMulterOptions = {
  storage: diskStorage({
    destination: (_req, _file, callback) => {
      ensureProductUploadDirectory();
      callback(null, PRODUCT_UPLOAD_DIRECTORY);
    },
    filename: (_req, file, callback) => {
      const extension = extname(file.originalname).toLowerCase();
      const safeBaseName = file.originalname
        .replace(extension, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 80);
      const filename = `${Date.now()}-${Math.round(Math.random() * 1_000_000)}-${safeBaseName || 'product'}${extension}`;

      callback(null, filename);
    },
  }),
  limits: {
    fileSize: PRODUCT_IMAGE_MAX_SIZE,
  },
  fileFilter: (
    _req: Request,
    file: UploadedProductFile,
    callback: (error: Error | null, acceptFile: boolean) => void,
  ) => {
    const extension = extname(file.originalname).toLowerCase();

    if (
      !ALLOWED_IMAGE_EXTENSIONS.has(extension) ||
      !ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype)
    ) {
      callback(
        new BadRequestException(t('product.invalidImageFile')) as unknown as Error,
        false,
      );
      return;
    }

    callback(null, true);
  },
};

import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { slugify } from '../common/utils/slugify.utils';
import { t } from '../common/utils/i18n.utils';
import {
  ProductEntity,
  ProductImageEntity,
  ProductStatus,
} from '../database/entities';
import {
  AdminProductListQueryDto,
  CreateAdminProductDto,
  UpdateAdminProductDto,
} from './dto/admin-product.dto';
import {
  FeaturedProductsQueryDto,
  ProductListSortBy,
  PublicProductsQueryDto,
} from './dto/public-product.dto';
import { deleteProductImageFiles } from './product-upload.utils';

type ProductItemResponse = {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  price: number;
  original_price: number | null;
  stock_quantity: number;
  images: string[];
  attributes: Record<string, unknown> | null;
  status: ProductStatus;
  is_featured: boolean;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

type ProductResponseMapper = (imagePath: string) => string;

type ProductListResponse = {
  data: ProductItemResponse[];
  meta: {
    current_page: number;
    limit: number;
    total_items: number;
    total_pages: number;
  };
};

type ProductCardResponse = {
  id: number;
  name: string;
  slug: string;
  price: number;
  images: string[];
};

type PublicSuccessResponse<T> = {
  message: 'success';
  data: T;
};

type PublicProductsListResponse = PublicSuccessResponse<ProductCardResponse[]> & {
  meta: {
    current_page: number;
    total_pages: number;
    total_items: number;
  };
};

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(ProductEntity)
    private readonly productRepository: Repository<ProductEntity>,
    @InjectRepository(ProductImageEntity)
    private readonly productImageRepository: Repository<ProductImageEntity>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  async getAdminProducts(
    query: AdminProductListQueryDto,
    mapImageUrl?: ProductResponseMapper,
  ): Promise<ProductListResponse> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;

    const qb = this.productRepository
      .createQueryBuilder('product')
      .leftJoinAndSelect('product.images', 'image')
      .orderBy('product.createdAt', 'DESC')
      .addOrderBy('image.sortOrder', 'ASC')
      .skip((page - 1) * limit)
      .take(limit);

    if (!query.include_deleted) {
      qb.andWhere('product.deletedAt IS NULL');
    } else {
      qb.withDeleted();
    }

    if (query.keyword) {
      qb.andWhere(
        '(LOWER(product.name) LIKE :keyword OR LOWER(product.slug) LIKE :keyword)',
        {
          keyword: `%${query.keyword.toLowerCase()}%`,
        },
      );
    }

    if (query.status) {
      qb.andWhere('product.status = :status', {
        status: query.status,
      });
    }

    const [products, totalItems] = await qb.getManyAndCount();

    return {
      data: products.map((product) => this.mapProduct(product, mapImageUrl)),
      meta: {
        current_page: page,
        limit,
        total_items: totalItems,
        total_pages: Math.max(1, Math.ceil(totalItems / limit)),
      },
    };
  }

  async getAdminProductById(
    id: number,
    mapImageUrl?: ProductResponseMapper,
  ): Promise<ProductItemResponse> {
    const product = await this.productRepository.findOne({
      where: {
        id,
      },
      relations: {
        images: true,
      },
      withDeleted: true,
    });

    if (!product) {
      throw new NotFoundException(t('product.notFound'));
    }

    return this.mapProduct(product, mapImageUrl);
  }

  async getFeaturedProducts(
    query: FeaturedProductsQueryDto,
    mapImageUrl?: ProductResponseMapper,
  ): Promise<PublicSuccessResponse<ProductCardResponse[]>> {
    const limit = query.limit ?? 8;

    const products = await this.productRepository
      .createQueryBuilder('product')
      .leftJoinAndSelect('product.images', 'image')
      .where('product.deletedAt IS NULL')
      .andWhere('product.status = :status', {
        status: ProductStatus.ACTIVE,
      })
      .andWhere('product.isFeatured = :isFeatured', {
        isFeatured: true,
      })
      .orderBy('product.createdAt', 'DESC')
      .addOrderBy('image.sortOrder', 'ASC')
      .take(limit)
      .getMany();

    return {
      message: 'success',
      data: products.map((product) => this.mapProductCard(product, mapImageUrl)),
    };
  }

  async getPublicProducts(
    query: PublicProductsQueryDto,
    mapImageUrl?: ProductResponseMapper,
  ): Promise<PublicProductsListResponse> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;

    if (
      query.min_price !== undefined &&
      query.max_price !== undefined &&
      query.min_price > query.max_price
    ) {
      throw new BadRequestException(t('product.invalidPriceRange'));
    }

    const qb = this.productRepository
      .createQueryBuilder('product')
      .leftJoinAndSelect('product.images', 'image')
      .where('product.deletedAt IS NULL')
      .andWhere('product.status = :status', {
        status: ProductStatus.ACTIVE,
      })
      .skip((page - 1) * limit)
      .take(limit);

    if (query.keyword) {
      qb.andWhere(
        "(LOWER(product.name) LIKE :keyword OR LOWER(COALESCE(product.description, '')) LIKE :keyword OR LOWER(product.slug) LIKE :keyword)",
        {
          keyword: `%${query.keyword.toLowerCase()}%`,
        },
      );
    }

    if (query.min_price !== undefined) {
      qb.andWhere('product.price >= :minPrice', {
        minPrice: query.min_price,
      });
    }

    if (query.max_price !== undefined) {
      qb.andWhere('product.price <= :maxPrice', {
        maxPrice: query.max_price,
      });
    }

    switch (query.sort_by) {
      case ProductListSortBy.PRICE_ASC:
        qb.orderBy('product.price', 'ASC');
        break;
      case ProductListSortBy.PRICE_DESC:
        qb.orderBy('product.price', 'DESC');
        break;
      case ProductListSortBy.NEWEST:
      default:
        qb.orderBy('product.createdAt', 'DESC');
        break;
    }

    qb.addOrderBy('image.sortOrder', 'ASC');

    const [products, totalItems] = await qb.getManyAndCount();

    return {
      message: 'success',
      data: products.map((product) => this.mapProductCard(product, mapImageUrl)),
      meta: {
        current_page: page,
        total_pages: Math.max(1, Math.ceil(totalItems / limit)),
        total_items: totalItems,
      },
    };
  }

  async getPublicProductByIdentifier(
    identifier: string,
    mapImageUrl?: ProductResponseMapper,
  ): Promise<PublicSuccessResponse<ProductItemResponse>> {
    const qb = this.productRepository
      .createQueryBuilder('product')
      .leftJoinAndSelect('product.images', 'image')
      .where('product.deletedAt IS NULL')
      .andWhere('product.status = :status', {
        status: ProductStatus.ACTIVE,
      });

    if (/^\d+$/.test(identifier)) {
      qb.andWhere('product.id = :id', {
        id: Number(identifier),
      });
    } else {
      qb.andWhere('product.slug = :slug', {
        slug: identifier,
      });
    }

    qb.orderBy('image.sortOrder', 'ASC');

    const product = await qb.getOne();

    if (!product) {
      throw new NotFoundException(t('product.notFound'));
    }

    return {
      message: 'success',
      data: this.mapProduct(product, mapImageUrl),
    };
  }

  async createAdminProduct(
    payload: CreateAdminProductDto,
    imagePaths: string[],
    mapImageUrl?: ProductResponseMapper,
  ): Promise<ProductItemResponse> {
    this.validatePricing(payload.price, payload.original_price);

    try {
      const product = await this.dataSource.transaction(async (manager) => {
        const productRepository = manager.getRepository(ProductEntity);
        const productImageRepository = manager.getRepository(ProductImageEntity);
        const slug = await this.ensureUniqueSlug(
          productRepository,
          payload.slug ?? payload.name,
        );

        const createdProduct = await productRepository.save(
          productRepository.create({
            name: payload.name,
            slug,
            description: payload.description ?? null,
            price: payload.price.toFixed(2),
            originalPrice:
              payload.original_price === undefined || payload.original_price === null
                ? null
                : payload.original_price.toFixed(2),
            stockQuantity: payload.stock_quantity,
            attributes: payload.attributes ?? null,
            status: payload.status ?? ProductStatus.ACTIVE,
            isFeatured: payload.is_featured ?? false,
          }),
        );

        await this.replaceProductImages(
          productImageRepository,
          createdProduct.id,
          imagePaths,
        );

        return await productRepository.findOneOrFail({
          where: {
            id: createdProduct.id,
          },
          relations: {
            images: true,
          },
        });
      });

      return this.mapProduct(product, mapImageUrl);
    } catch (error) {
      deleteProductImageFiles(imagePaths);
      throw error;
    }
  }

  async updateAdminProduct(
    id: number,
    payload: UpdateAdminProductDto,
    imagePaths?: string[],
    mapImageUrl?: ProductResponseMapper,
  ): Promise<ProductItemResponse> {
    if (payload.price !== undefined) {
      this.validatePricing(payload.price, payload.original_price);
    } else if (payload.original_price !== undefined) {
      const existingProduct = await this.productRepository.findOne({
        where: {
          id,
        },
        withDeleted: true,
      });

      if (!existingProduct) {
        throw new NotFoundException(t('product.notFound'));
      }

      this.validatePricing(
        Number(existingProduct.price),
        payload.original_price,
      );
    }

    let replacedImagePaths: string[] = [];

    try {
      const product = await this.dataSource.transaction(async (manager) => {
        const productRepository = manager.getRepository(ProductEntity);
        const productImageRepository = manager.getRepository(ProductImageEntity);

        const existingProduct = await productRepository.findOne({
          where: {
            id,
          },
          relations: {
            images: true,
          },
          withDeleted: true,
        });

        if (!existingProduct) {
          throw new NotFoundException(t('product.notFound'));
        }

        const nextSlug =
          payload.slug !== undefined
            ? await this.ensureUniqueSlug(productRepository, payload.slug, id)
            : payload.name !== undefined
              ? await this.ensureUniqueSlug(productRepository, payload.name, id)
              : existingProduct.slug;

        replacedImagePaths = (existingProduct.images ?? []).map(
          (image) => image.imageUrl,
        );

        await productRepository.save(
          productRepository.create({
            ...existingProduct,
            name: payload.name ?? existingProduct.name,
            slug: nextSlug,
            description:
              payload.description === undefined
                ? existingProduct.description
                : payload.description,
            price:
              payload.price === undefined
                ? existingProduct.price
                : payload.price.toFixed(2),
            originalPrice:
              payload.original_price === undefined
                ? existingProduct.originalPrice
                : payload.original_price === null
                  ? null
                  : payload.original_price.toFixed(2),
            stockQuantity:
              payload.stock_quantity ?? existingProduct.stockQuantity,
            attributes:
              payload.attributes === undefined
                ? existingProduct.attributes
                : payload.attributes,
            status: payload.status ?? existingProduct.status,
            isFeatured: payload.is_featured ?? existingProduct.isFeatured,
          }),
        );

        if (imagePaths !== undefined) {
          await this.replaceProductImages(
            productImageRepository,
            existingProduct.id,
            imagePaths,
          );
        }

        return await productRepository.findOneOrFail({
          where: {
            id,
          },
          relations: {
            images: true,
          },
          withDeleted: true,
        });
      });

      if (imagePaths !== undefined) {
        deleteProductImageFiles(replacedImagePaths);
      }

      return this.mapProduct(product, mapImageUrl);
    } catch (error) {
      if (imagePaths !== undefined) {
        deleteProductImageFiles(imagePaths);
      }

      throw error;
    }
  }

  async deleteAdminProduct(id: number): Promise<{ message: string }> {
    const product = await this.productRepository.findOne({
      where: {
        id,
      },
    });

    if (!product) {
      throw new NotFoundException(t('product.notFound'));
    }

    await this.productRepository.softDelete({
      id,
    });

    return {
      message: 'success',
    };
  }

  private async ensureUniqueSlug(
    repository: Repository<ProductEntity>,
    source: string,
    excludeId?: number,
  ): Promise<string> {
    const baseSlug = slugify(source);

    if (!baseSlug) {
      throw new BadRequestException(t('product.invalidSlug'));
    }

    let slug = baseSlug;
    let suffix = 1;

    while (true) {
      const existingProduct = await repository.findOne({
        where: {
          slug,
        },
        withDeleted: true,
      });

      if (!existingProduct || existingProduct.id === excludeId) {
        return slug;
      }

      suffix += 1;
      slug = `${baseSlug}-${suffix}`;
    }
  }

  private async replaceProductImages(
    repository: Repository<ProductImageEntity>,
    productId: number,
    imagePaths: string[],
  ): Promise<void> {
    await repository.delete({
      productId,
    });

    if (imagePaths.length === 0) {
      return;
    }

    await repository.save(
      imagePaths.map((imagePath, index) =>
        repository.create({
          productId,
          imageUrl: imagePath,
          isPrimary: index === 0,
          sortOrder: index,
        }),
      ),
    );
  }

  private validatePricing(
    price: number,
    originalPrice?: number | null,
  ): void {
    if (originalPrice !== undefined && originalPrice !== null && originalPrice < price) {
      throw new BadRequestException(t('product.originalPriceInvalid'));
    }
  }

  private mapProduct(
    product: ProductEntity,
    mapImageUrl?: ProductResponseMapper,
  ): ProductItemResponse {
    const sortedImages = [...(product.images ?? [])].sort(
      (left, right) => left.sortOrder - right.sortOrder,
    );

    return {
      id: product.id,
      name: product.name,
      slug: product.slug,
      description: product.description,
      price: Number(product.price),
      original_price:
        product.originalPrice === null ? null : Number(product.originalPrice),
      stock_quantity: product.stockQuantity,
      images: sortedImages.map((image) =>
        mapImageUrl ? mapImageUrl(image.imageUrl) : image.imageUrl,
      ),
      attributes: product.attributes,
      status: product.status,
      is_featured: product.isFeatured,
      created_at: product.createdAt.toISOString(),
      updated_at: product.updatedAt.toISOString(),
      deleted_at: product.deletedAt?.toISOString() ?? null,
    };
  }

  private mapProductCard(
    product: ProductEntity,
    mapImageUrl?: ProductResponseMapper,
  ): ProductCardResponse {
    const sortedImages = [...(product.images ?? [])].sort(
      (left, right) => left.sortOrder - right.sortOrder,
    );

    return {
      id: product.id,
      name: product.name,
      slug: product.slug,
      price: Number(product.price),
      images: sortedImages.map((image) =>
        mapImageUrl ? mapImageUrl(image.imageUrl) : image.imageUrl,
      ),
    };
  }
}

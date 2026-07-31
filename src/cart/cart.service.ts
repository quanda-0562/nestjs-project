import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { t } from '../common/utils/i18n.utils';
import {
  CartItemEntity,
  ProductEntity,
  ProductStatus,
} from '../database/entities';
import { AddCartItemDto, UpdateCartItemDto } from './dto/cart.dto';

type CartSummaryResponse = {
  items: Array<{
    product_id: number;
    name: string;
    price: number;
    quantity: number;
    item_total: number;
  }>;
  cart_total: number;
};

@Injectable()
export class CartService {
  constructor(
    @InjectRepository(CartItemEntity)
    private readonly cartItemRepository: Repository<CartItemEntity>,
    @InjectRepository(ProductEntity)
    private readonly productRepository: Repository<ProductEntity>,
  ) {}

  async addItem(userId: number, payload: AddCartItemDto): Promise<{ message: string }> {
    const product = await this.findActiveProductOrThrow(payload.product_id);
    const existingCartItem = await this.cartItemRepository.findOne({
      where: {
        userId,
        productId: payload.product_id,
      },
    });

    const nextQuantity = (existingCartItem?.quantity ?? 0) + payload.quantity;
    this.ensureQuantityWithinStock(nextQuantity, product.stockQuantity);

    await this.cartItemRepository.save(
      this.cartItemRepository.create({
        userId,
        productId: payload.product_id,
        quantity: nextQuantity,
      }),
    );

    return {
      message: 'success',
    };
  }

  async updateItem(
    userId: number,
    productId: number,
    payload: UpdateCartItemDto,
  ): Promise<{ message: string }> {
    const product = await this.findActiveProductOrThrow(productId);
    const existingCartItem = await this.cartItemRepository.findOne({
      where: {
        userId,
        productId,
      },
    });

    if (!existingCartItem) {
      throw new NotFoundException(t('cart.itemNotFound'));
    }

    this.ensureQuantityWithinStock(payload.quantity, product.stockQuantity);

    await this.cartItemRepository.save(
      this.cartItemRepository.create({
        ...existingCartItem,
        quantity: payload.quantity,
      }),
    );

    return {
      message: 'success',
    };
  }

  async deleteItem(userId: number, productId: number): Promise<{ message: string }> {
    const existingCartItem = await this.cartItemRepository.findOne({
      where: {
        userId,
        productId,
      },
    });

    if (!existingCartItem) {
      throw new NotFoundException(t('cart.itemNotFound'));
    }

    await this.cartItemRepository.delete({
      userId,
      productId,
    });

    return {
      message: 'success',
    };
  }

  async clearCart(userId: number): Promise<{ message: string }> {
    await this.cartItemRepository.delete({
      userId,
    });

    return {
      message: 'success',
    };
  }

  async getCart(userId: number): Promise<CartSummaryResponse> {
    const cartItems = await this.cartItemRepository
      .createQueryBuilder('cartItem')
      .innerJoinAndSelect('cartItem.product', 'product')
      .where('cartItem.userId = :userId', {
        userId,
      })
      .andWhere('product.deletedAt IS NULL')
      .andWhere('product.status = :status', {
        status: ProductStatus.ACTIVE,
      })
      .orderBy('cartItem.createdAt', 'ASC')
      .getMany();

    const items = cartItems.map((cartItem) => {
      const price = Number(cartItem.product.price);
      const itemTotal = price * cartItem.quantity;

      return {
        product_id: cartItem.productId,
        name: cartItem.product.name,
        price,
        quantity: cartItem.quantity,
        item_total: itemTotal,
      };
    });

    return {
      items,
      cart_total: items.reduce((sum, item) => sum + item.item_total, 0),
    };
  }

  private async findActiveProductOrThrow(productId: number): Promise<ProductEntity> {
    const product = await this.productRepository.findOne({
      where: {
        id: productId,
        status: ProductStatus.ACTIVE,
      },
    });

    if (!product || product.deletedAt) {
      throw new NotFoundException(t('product.notFound'));
    }

    return product;
  }

  private ensureQuantityWithinStock(quantity: number, stockQuantity: number): void {
    if (quantity > stockQuantity) {
      throw new BadRequestException(t('cart.quantityExceedsStock'));
    }
  }
}

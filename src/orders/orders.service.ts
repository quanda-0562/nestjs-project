import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, EntityManager, Repository } from 'typeorm';
import { t } from '../common/utils/i18n.utils';
import {
  CartItemEntity,
  OrderEntity,
  OrderItemEntity,
  OrderPaymentMethod,
  OrderStatus,
  OrderStatusHistoryEntity,
  ProductEntity,
  ProductImageEntity,
} from '../database/entities';
import { EmailJobsService } from '../notifications/email-jobs.service';
import {
  AdminOrdersQueryDto,
  CancelOrderDto,
  CreateOrderDto,
  OrdersQueryDto,
  UpdateAdminOrderStatusDto,
} from './dto/orders.dto';

type OrderSummaryResponse = {
  order_id: number;
  total_amount: number;
  status: OrderStatus;
  created_at: string;
};

type OrdersListResponse = {
  data: OrderSummaryResponse[];
  meta: {
    current_page: number;
    total_pages: number;
  };
};

type OrderDetailResponse = {
  order_id: number;
  status: OrderStatus;
  shipping_address: string;
  payment_method: OrderPaymentMethod;
  total_amount: number;
  created_at: string;
  items: Array<{
    product_id: number;
    name: string;
    price: number;
    quantity: number;
    item_total: number;
  }>;
};

type AdminOrderSummaryResponse = OrderSummaryResponse & {
  user_id: number;
  user_email: string | null;
};

type AdminOrdersListResponse = {
  data: AdminOrderSummaryResponse[];
  meta: {
    current_page: number;
    total_pages: number;
  };
};

type AdminOrderDetailResponse = OrderDetailResponse & {
  user_id: number;
  user_email: string | null;
  phone_number: string;
  updated_at: string;
  status_history: Array<{
    from_status: OrderStatus | null;
    to_status: OrderStatus;
    reason: string | null;
    changed_by_user_id: number | null;
    created_at: string;
  }>;
};

const ADMIN_ORDER_ALLOWED_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  [OrderStatus.PENDING]: [OrderStatus.PROCESSING, OrderStatus.REJECTED],
  [OrderStatus.PROCESSING]: [OrderStatus.SHIPPED, OrderStatus.REJECTED],
  [OrderStatus.SHIPPED]: [OrderStatus.DELIVERED],
  [OrderStatus.DELIVERED]: [],
  [OrderStatus.CANCELLED]: [],
  [OrderStatus.REJECTED]: [],
};

@Injectable()
export class OrdersService {
  constructor(
    @InjectRepository(OrderEntity)
    private readonly orderRepository: Repository<OrderEntity>,
    @InjectRepository(OrderItemEntity)
    private readonly orderItemRepository: Repository<OrderItemEntity>,
    @InjectRepository(OrderStatusHistoryEntity)
    private readonly orderStatusHistoryRepository: Repository<OrderStatusHistoryEntity>,
    @InjectRepository(CartItemEntity)
    private readonly cartItemRepository: Repository<CartItemEntity>,
    @InjectRepository(ProductEntity)
    private readonly productRepository: Repository<ProductEntity>,
    private readonly emailJobsService: EmailJobsService,
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  async createOrder(
    userId: number,
    payload: CreateOrderDto,
  ): Promise<{
    message: string;
    data: {
      order_id: number;
      total_amount: number;
      status: OrderStatus;
    };
  }> {
    const createdOrder = await this.dataSource.transaction(async (manager) => {
      const cartRepository = manager.getRepository(CartItemEntity);
      const productRepository = manager.getRepository(ProductEntity);
      const orderRepository = manager.getRepository(OrderEntity);
      const orderItemRepository = manager.getRepository(OrderItemEntity);
      const orderStatusHistoryRepository =
        manager.getRepository(OrderStatusHistoryEntity);

      const cartItems = await cartRepository.find({
        where: {
          userId,
        },
      });

      if (cartItems.length === 0) {
        throw new BadRequestException(t('order.cartEmpty'));
      }

      const orderItemsPayload: Array<{
        product: ProductEntity;
        quantity: number;
        productImage: string | null;
      }> = [];

      let totalAmount = 0;

      for (const cartItem of cartItems) {
        const product = await productRepository
          .createQueryBuilder('product')
          .setLock('pessimistic_write')
          .where('product.id = :id', {
            id: cartItem.productId,
          })
          .andWhere('product.deletedAt IS NULL')
          .getOne();

        if (!product) {
          throw new NotFoundException(t('product.notFound'));
        }

        if (product.stockQuantity < cartItem.quantity) {
          throw new ConflictException(t('order.stockConflict'));
        }

        const price = Number(product.price);
        totalAmount += price * cartItem.quantity;

        const primaryImage = await manager.getRepository(ProductImageEntity).findOne({
          where: {
            productId: product.id,
            isPrimary: true,
          },
        });

        orderItemsPayload.push({
          product,
          quantity: cartItem.quantity,
          productImage: primaryImage?.imageUrl ?? null,
        });
      }

      const order = await orderRepository.save(
        orderRepository.create({
          userId,
          shippingAddress: payload.shipping_address,
          phoneNumber: payload.phone_number,
          paymentMethod: payload.payment_method,
          totalAmount: totalAmount.toFixed(2),
          status: OrderStatus.PENDING,
        }),
      );

      await orderItemRepository.save(
        orderItemsPayload.map((item) =>
          orderItemRepository.create({
            orderId: order.id,
            productId: item.product.id,
            productName: item.product.name,
            productSlug: item.product.slug,
            productImage: item.productImage,
            unitPrice: item.product.price,
            quantity: item.quantity,
            itemTotal: (Number(item.product.price) * item.quantity).toFixed(2),
          }),
        ),
      );

      await orderStatusHistoryRepository.save(
        orderStatusHistoryRepository.create({
          orderId: order.id,
          fromStatus: null,
          toStatus: OrderStatus.PENDING,
          reason: null,
          changedByUserId: userId,
        }),
      );

      for (const item of orderItemsPayload) {
        item.product.stockQuantity -= item.quantity;
        await productRepository.save(item.product);
      }

      await cartRepository.delete({
        userId,
      });

      return order;
    });

    await this.emailJobsService.enqueueOrderCreatedEmail(createdOrder.id);

    return {
      message: t('order.createSuccess'),
      data: {
        order_id: Number(createdOrder.id),
        total_amount: Number(createdOrder.totalAmount),
        status: createdOrder.status,
      },
    };
  }

  async getOrders(userId: number, query: OrdersQueryDto): Promise<OrdersListResponse> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;

    const qb = this.orderRepository
      .createQueryBuilder('order')
      .where('order.userId = :userId', {
        userId,
      })
      .orderBy('order.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    if (query.status) {
      qb.andWhere('order.status = :status', {
        status: query.status,
      });
    }

    const [orders, totalItems] = await qb.getManyAndCount();

    return {
      data: orders.map((order) => ({
        order_id: Number(order.id),
        total_amount: Number(order.totalAmount),
        status: order.status,
        created_at: order.createdAt.toISOString(),
      })),
      meta: {
        current_page: page,
        total_pages: Math.max(1, Math.ceil(totalItems / limit)),
      },
    };
  }

  async getOrderById(userId: number, orderId: number): Promise<OrderDetailResponse> {
    const order = await this.orderRepository.findOne({
      where: {
        id: String(orderId),
      },
      relations: {
        items: true,
      },
    });

    if (!order) {
      throw new NotFoundException(t('order.notFound'));
    }

    if (order.userId !== userId) {
      throw new ForbiddenException(t('order.forbidden'));
    }

    return {
      order_id: Number(order.id),
      status: order.status,
      shipping_address: order.shippingAddress,
      payment_method: order.paymentMethod,
      total_amount: Number(order.totalAmount),
      created_at: order.createdAt.toISOString(),
      items: order.items.map((item) => ({
        product_id: item.productId,
        name: item.productName,
        price: Number(item.unitPrice),
        quantity: item.quantity,
        item_total: Number(item.itemTotal),
      })),
    };
  }

  async cancelOrder(
    userId: number,
    orderId: number,
    payload: CancelOrderDto,
  ): Promise<{
    message: string;
    data: {
      order_id: number;
      status: OrderStatus;
      updated_at: string;
    };
  }> {
    const cancelledOrder = await this.dataSource.transaction(async (manager) => {
      const orderRepository = manager.getRepository(OrderEntity);
      const orderItemRepository = manager.getRepository(OrderItemEntity);
      const productRepository = manager.getRepository(ProductEntity);
      const orderStatusHistoryRepository =
        manager.getRepository(OrderStatusHistoryEntity);

      const order = await orderRepository.findOne({
        where: {
          id: String(orderId),
        },
      });

      if (!order) {
        throw new NotFoundException(t('order.notFound'));
      }

      if (order.userId !== userId) {
        throw new ForbiddenException(t('order.forbidden'));
      }

      if (order.status !== OrderStatus.PENDING) {
        throw new BadRequestException(t('order.cancelNotAllowed'));
      }

      const orderItems = await orderItemRepository.find({
        where: {
          orderId: order.id,
        },
      });

      for (const orderItem of orderItems) {
        const product = await productRepository
          .createQueryBuilder('product')
          .setLock('pessimistic_write')
          .where('product.id = :id', {
            id: orderItem.productId,
          })
          .getOne();

        if (!product) {
          throw new NotFoundException(t('product.notFound'));
        }

        product.stockQuantity += orderItem.quantity;
        await productRepository.save(product);
      }

      const previousStatus = order.status;
      order.status = OrderStatus.CANCELLED;
      const savedOrder = await orderRepository.save(order);

      await orderStatusHistoryRepository.save(
        orderStatusHistoryRepository.create({
          orderId: savedOrder.id,
          fromStatus: previousStatus,
          toStatus: OrderStatus.CANCELLED,
          reason: payload.cancel_reason ?? null,
          changedByUserId: userId,
        }),
      );

      return savedOrder;
    });

    return {
      message: t('order.cancelSuccess'),
      data: {
        order_id: Number(cancelledOrder.id),
        status: cancelledOrder.status,
        updated_at: cancelledOrder.updatedAt.toISOString(),
      },
    };
  }

  async getAdminOrders(query: AdminOrdersQueryDto): Promise<AdminOrdersListResponse> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;

    const qb = this.orderRepository
      .createQueryBuilder('order')
      .leftJoinAndSelect('order.user', 'user')
      .orderBy('order.createdAt', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    if (query.status) {
      qb.andWhere('order.status = :status', {
        status: query.status,
      });
    }

    if (query.date_from) {
      qb.andWhere('DATE(order.createdAt) >= :dateFrom', {
        dateFrom: query.date_from,
      });
    }

    if (query.date_to) {
      qb.andWhere('DATE(order.createdAt) <= :dateTo', {
        dateTo: query.date_to,
      });
    }

    const [orders, totalItems] = await qb.getManyAndCount();

    return {
      data: orders.map((order) => ({
        order_id: Number(order.id),
        user_id: order.userId,
        user_email: order.user?.email ?? null,
        total_amount: Number(order.totalAmount),
        status: order.status,
        created_at: order.createdAt.toISOString(),
      })),
      meta: {
        current_page: page,
        total_pages: Math.max(1, Math.ceil(totalItems / limit)),
      },
    };
  }

  async getAdminOrderById(orderId: number): Promise<AdminOrderDetailResponse> {
    const order = await this.orderRepository.findOne({
      where: {
        id: String(orderId),
      },
      relations: {
        user: true,
        items: true,
        statusHistories: true,
      },
      order: {
        statusHistories: {
          createdAt: 'ASC',
        },
      },
    });

    if (!order) {
      throw new NotFoundException(t('order.notFound'));
    }

    return {
      order_id: Number(order.id),
      user_id: order.userId,
      user_email: order.user?.email ?? null,
      status: order.status,
      shipping_address: order.shippingAddress,
      phone_number: order.phoneNumber,
      payment_method: order.paymentMethod,
      total_amount: Number(order.totalAmount),
      created_at: order.createdAt.toISOString(),
      updated_at: order.updatedAt.toISOString(),
      items: order.items.map((item) => ({
        product_id: item.productId,
        name: item.productName,
        price: Number(item.unitPrice),
        quantity: item.quantity,
        item_total: Number(item.itemTotal),
      })),
      status_history: order.statusHistories.map((history) => ({
        from_status: history.fromStatus,
        to_status: history.toStatus,
        reason: history.reason,
        changed_by_user_id: history.changedByUserId,
        created_at: history.createdAt.toISOString(),
      })),
    };
  }

  async updateAdminOrderStatus(
    orderId: number,
    payload: UpdateAdminOrderStatusDto,
    adminUserId: number,
  ): Promise<{
    message: string;
    data: {
      order_id: number;
      status: OrderStatus;
      updated_at: string;
    };
  }> {
    const updatedOrder = await this.dataSource.transaction(async (manager) => {
      const orderRepository = manager.getRepository(OrderEntity);
      const orderStatusHistoryRepository =
        manager.getRepository(OrderStatusHistoryEntity);

      const order = await orderRepository.findOne({
        where: {
          id: String(orderId),
        },
      });

      if (!order) {
        throw new NotFoundException(t('order.notFound'));
      }

      this.assertAdminOrderTransition(order.status, payload.status);

      if (payload.status === OrderStatus.REJECTED) {
        await this.restoreOrderStock(manager, order.id);
      }

      const previousStatus = order.status;
      order.status = payload.status;
      const savedOrder = await orderRepository.save(order);

      await orderStatusHistoryRepository.save(
        orderStatusHistoryRepository.create({
          orderId: savedOrder.id,
          fromStatus: previousStatus,
          toStatus: payload.status,
          reason: payload.reject_reason ?? null,
          changedByUserId: adminUserId,
        }),
      );

      return savedOrder;
    });

    if (
      updatedOrder.status === OrderStatus.PROCESSING ||
      updatedOrder.status === OrderStatus.REJECTED
    ) {
      await this.emailJobsService.enqueueOrderStatusEmail(
        updatedOrder.id,
        updatedOrder.status,
        payload.reject_reason ?? null,
      );
    }

    return {
      message: t('order.statusUpdatedSuccess'),
      data: {
        order_id: Number(updatedOrder.id),
        status: updatedOrder.status,
        updated_at: updatedOrder.updatedAt.toISOString(),
      },
    };
  }

  private assertAdminOrderTransition(
    currentStatus: OrderStatus,
    nextStatus: OrderStatus,
  ): void {
    if (!ADMIN_ORDER_ALLOWED_TRANSITIONS[currentStatus].includes(nextStatus)) {
      throw new BadRequestException(t('order.invalidStatusTransition'));
    }
  }

  // Lock products before restoring stock so repeated status updates cannot corrupt inventory.
  private async restoreOrderStock(
    manager: EntityManager,
    orderId: string,
  ): Promise<void> {
    const orderItemRepository = manager.getRepository(OrderItemEntity);
    const productRepository = manager.getRepository(ProductEntity);
    const orderItems = await orderItemRepository.find({
      where: {
        orderId,
      },
    });

    for (const orderItem of orderItems) {
      const product = await productRepository
        .createQueryBuilder('product')
        .setLock('pessimistic_write')
        .where('product.id = :id', {
          id: orderItem.productId,
        })
        .getOne();

      if (!product) {
        throw new NotFoundException(t('product.notFound'));
      }

      product.stockQuantity += orderItem.quantity;
      await productRepository.save(product);
    }
  }
}

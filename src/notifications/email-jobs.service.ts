import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import {
  EmailAggregateType,
  EmailJobEntity,
  EmailTemplateKey,
  OrderEntity,
  OrderStatus,
  UserEntity,
  UserRole,
} from '../database/entities';
import { EmailTemplateRendererService } from './email-template-renderer.service';

@Injectable()
export class EmailJobsService {
  private readonly logger = new Logger(EmailJobsService.name);

  constructor(
    @InjectRepository(EmailJobEntity)
    private readonly emailJobRepository: Repository<EmailJobEntity>,
    @InjectRepository(OrderEntity)
    private readonly orderRepository: Repository<OrderEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
    private readonly configService: ConfigService,
    private readonly emailTemplateRenderer: EmailTemplateRendererService,
  ) {}

  async enqueueOrderCreatedEmail(orderId: string): Promise<void> {
    const order = await this.orderRepository.findOne({
      where: {
        id: orderId,
      },
      relations: {
        user: true,
        items: true,
      },
    });

    if (!order || !order.user) {
      this.logger.warn(`Skipping order created email because order ${orderId} was not found`);
      return;
    }

    const subject = `Order #${order.id} received`;

    await this.emailJobRepository.save(
      this.emailJobRepository.create({
        aggregateType: EmailAggregateType.ORDER,
        aggregateId: order.id,
        recipientEmail: order.user.email,
        templateKey: EmailTemplateKey.ORDER_CREATED,
        payload: {
          subject,
          html: this.emailTemplateRenderer.render(EmailTemplateKey.ORDER_CREATED, {
            subject,
            brand_name: this.getBrandName(),
            recipient_email: order.user.email,
            support_email: this.getSupportEmail(),
            order: this.serializeOrder(order),
          }),
          order: this.serializeOrder(order),
        },
        scheduledAt: new Date(),
      }),
    );
  }

  async enqueueOrderStatusEmail(
    orderId: string,
    nextStatus: OrderStatus.PROCESSING | OrderStatus.REJECTED,
    rejectReason?: string | null,
  ): Promise<void> {
    const order = await this.orderRepository.findOne({
      where: {
        id: orderId,
      },
      relations: {
        user: true,
        items: true,
      },
    });

    if (!order || !order.user) {
      this.logger.warn(`Skipping order status email because order ${orderId} was not found`);
      return;
    }

    const templateKey =
      nextStatus === OrderStatus.PROCESSING
        ? EmailTemplateKey.ORDER_PROCESSING
        : EmailTemplateKey.ORDER_REJECTED;
    const subject =
      nextStatus === OrderStatus.PROCESSING
        ? `Order #${order.id} confirmed`
        : `Order #${order.id} rejected`;
    const orderPayload = this.serializeOrder(order);

    await this.emailJobRepository.save(
      this.emailJobRepository.create({
        aggregateType: EmailAggregateType.ORDER,
        aggregateId: order.id,
        recipientEmail: order.user.email,
        templateKey,
        payload: {
          subject,
          html: this.emailTemplateRenderer.render(templateKey, {
            subject,
            brand_name: this.getBrandName(),
            recipient_email: order.user.email,
            support_email: this.getSupportEmail(),
            status_label:
              nextStatus === OrderStatus.PROCESSING
                ? 'Đã xác nhận'
                : 'Đã từ chối',
            order: orderPayload,
            reject_reason: rejectReason ?? null,
          }),
          order: orderPayload,
          reject_reason: rejectReason ?? null,
        },
        scheduledAt: new Date(),
      }),
    );
  }

  async enqueueDailyRevenueReport(
    reportDate: string,
    summary: {
      totalRevenue: number;
      deliveredOrders: number;
      cancelledOrders: number;
      rejectedOrders: number;
    },
    manager?: EntityManager,
  ): Promise<number> {
    const userRepository = manager?.getRepository(UserEntity) ?? this.userRepository;
    const emailJobRepository =
      manager?.getRepository(EmailJobEntity) ?? this.emailJobRepository;

    const adminUsers = await userRepository.find({
      where: {
        role: UserRole.ADMIN,
      },
    });

    if (adminUsers.length === 0) {
      this.logger.warn(`Skipping daily revenue report for ${reportDate} because no admin user exists`);
      return 0;
    }

    await emailJobRepository.save(
      adminUsers.map((adminUser) => {
        const subject = `Daily revenue report for ${reportDate}`;
        const summaryPayload = {
          total_revenue: summary.totalRevenue,
          delivered_orders: summary.deliveredOrders,
          cancelled_orders: summary.cancelledOrders,
          rejected_orders: summary.rejectedOrders,
          queued_email_count: adminUsers.length,
        };

        return emailJobRepository.create({
          aggregateType: EmailAggregateType.SYSTEM,
          aggregateId: null,
          recipientEmail: adminUser.email,
          templateKey: EmailTemplateKey.DAILY_REVENUE_REPORT,
          payload: {
            subject,
            html: this.emailTemplateRenderer.render(
              EmailTemplateKey.DAILY_REVENUE_REPORT,
              {
                subject,
                brand_name: this.getBrandName(),
                support_email: this.getSupportEmail(),
                report_date: reportDate,
                summary: summaryPayload,
              },
            ),
            report_date: reportDate,
            summary: summaryPayload,
          },
          scheduledAt: new Date(),
        });
      }),
    );

    return adminUsers.length;
  }

  private serializeOrder(order: OrderEntity): Record<string, unknown> {
    return {
      order_id: Number(order.id),
      status: order.status,
      shipping_address: order.shippingAddress,
      phone_number: order.phoneNumber,
      payment_method: order.paymentMethod,
      total_amount: Number(order.totalAmount),
      created_at: order.createdAt.toISOString(),
      items: order.items.map((item) => ({
        product_id: item.productId,
        name: item.productName,
        image: item.productImage,
        price: Number(item.unitPrice),
        quantity: item.quantity,
        item_total: Number(item.itemTotal),
      })),
    };
  }

  private getBrandName(): string {
    return this.configService.get<string>('EMAIL_BRAND_NAME') ?? 'NestJS Shop';
  }

  private getSupportEmail(): string {
    return (
      this.configService.get<string>('EMAIL_SUPPORT_EMAIL') ??
      this.configService.get<string>('EMAIL_FROM') ??
      'support@nestjs-shop.local'
    );
  }
}

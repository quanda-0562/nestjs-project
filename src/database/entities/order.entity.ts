import { Check, Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { OrderPaymentMethod, OrderStatus } from './database.enums';
import { OrderItemEntity } from './order-item.entity';
import { OrderStatusHistoryEntity } from './order-status-history.entity';
import { UserEntity } from './user.entity';

@Entity({ name: 'orders' })
@Index('idx_orders_user_created_at', ['userId', 'createdAt'])
@Index('idx_orders_status_created_at', ['status', 'createdAt'])
@Index('idx_orders_status_updated_at', ['status', 'updatedAt'])
@Check('chk_orders_total_amount', '"total_amount" >= 0')
export class OrderEntity {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: string;

  @Column({ name: 'user_id', type: 'int' })
  userId!: number;

  @Column({ name: 'shipping_address', type: 'text' })
  shippingAddress!: string;

  @Column({ name: 'phone_number', type: 'varchar', length: 20 })
  phoneNumber!: string;

  @Column({
    name: 'payment_method',
    type: 'enum',
    enum: OrderPaymentMethod,
    default: OrderPaymentMethod.COD,
  })
  paymentMethod!: OrderPaymentMethod;

  @Column({ name: 'total_amount', type: 'decimal', precision: 15, scale: 2 })
  totalAmount!: string;

  @Column({
    type: 'enum',
    enum: OrderStatus,
    default: OrderStatus.PENDING,
  })
  status!: OrderStatus;

  @CreateDateColumn({ name: 'created_at', type: 'timestamp' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamp' })
  updatedAt!: Date;

  @ManyToOne(() => UserEntity, (user) => user.orders, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: UserEntity;

  @OneToMany(() => OrderItemEntity, (orderItem) => orderItem.order)
  items!: OrderItemEntity[];

  @OneToMany(() => OrderStatusHistoryEntity, (statusHistory) => statusHistory.order)
  statusHistories!: OrderStatusHistoryEntity[];
}

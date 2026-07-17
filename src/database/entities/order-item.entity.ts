import { Check, Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { OrderEntity } from './order.entity';
import { ProductEntity } from './product.entity';

@Entity({ name: 'order_items' })
@Index('idx_order_items_order_id', ['orderId'])
@Index('idx_order_items_product_id', ['productId'])
@Check('chk_order_items_price', '"unit_price" > 0')
@Check('chk_order_items_quantity', '"quantity" > 0')
@Check('chk_order_items_total', '"item_total" >= 0')
export class OrderItemEntity {
  @PrimaryGeneratedColumn({ type: 'bigint' })
  id!: string;

  @Column({ name: 'order_id', type: 'bigint' })
  orderId!: string;

  @Column({ name: 'product_id', type: 'int' })
  productId!: number;

  @Column({ name: 'product_name', type: 'varchar', length: 255 })
  productName!: string;

  @Column({ name: 'product_slug', type: 'varchar', length: 255 })
  productSlug!: string;

  @Column({ name: 'product_image', type: 'varchar', length: 500, nullable: true })
  productImage!: string | null;

  @Column({ name: 'unit_price', type: 'decimal', precision: 12, scale: 2 })
  unitPrice!: string;

  @Column({ type: 'int' })
  quantity!: number;

  @Column({ name: 'item_total', type: 'decimal', precision: 15, scale: 2 })
  itemTotal!: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamp' })
  createdAt!: Date;

  @ManyToOne(() => OrderEntity, (order) => order.items, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'order_id' })
  order!: OrderEntity;

  @ManyToOne(() => ProductEntity, (product) => product.orderItems, { onDelete: 'NO ACTION' })
  @JoinColumn({ name: 'product_id' })
  product!: ProductEntity;
}

import { CreateDateColumn, Entity, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn, Column } from 'typeorm';
import { AccessTokenBlacklistEntity } from './access-token-blacklist.entity';
import { CartItemEntity } from './cart-item.entity';
import { UserRole } from './database.enums';
import { OrderEntity } from './order.entity';
import { OrderStatusHistoryEntity } from './order-status-history.entity';
import { UserRefreshTokenEntity } from './user-refresh-token.entity';

@Entity({ name: 'users' })
export class UserEntity {
  @PrimaryGeneratedColumn({ type: 'int' })
  id!: number;

  @Column({ type: 'varchar', length: 100, unique: true })
  username!: string;

  @Column({ type: 'varchar', length: 150, unique: true })
  email!: string;

  @Column({ name: 'password_hash', type: 'varchar', length: 255 })
  passwordHash!: string;

  // 0 = admin, 1 = user. Default new accounts to the standard user role.
  @Column({ type: 'int', default: UserRole.USER })
  role!: UserRole;

  @CreateDateColumn({ name: 'created_at', type: 'timestamp' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamp' })
  updatedAt!: Date;

  @OneToMany(() => UserRefreshTokenEntity, (refreshToken) => refreshToken.user)
  refreshTokens!: UserRefreshTokenEntity[];

  @OneToMany(() => AccessTokenBlacklistEntity, (blacklistedToken) => blacklistedToken.user)
  blacklistedTokens!: AccessTokenBlacklistEntity[];

  @OneToMany(() => CartItemEntity, (cartItem) => cartItem.user)
  cartItems!: CartItemEntity[];

  @OneToMany(() => OrderEntity, (order) => order.user)
  orders!: OrderEntity[];

  @OneToMany(() => OrderStatusHistoryEntity, (statusHistory) => statusHistory.changedByUser)
  changedOrderStatuses!: OrderStatusHistoryEntity[];
}

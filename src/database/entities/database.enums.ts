export enum ProductStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
}

export enum UserRole {
  ADMIN = 0,
  USER = 1,
}

export enum OrderPaymentMethod {
  COD = 'COD',
}

export enum OrderStatus {
  PENDING = 'pending',
  PROCESSING = 'processing',
  SHIPPED = 'shipped',
  DELIVERED = 'delivered',
  CANCELLED = 'cancelled',
  REJECTED = 'rejected',
}

export enum EmailAggregateType {
  ORDER = 'order',
  SYSTEM = 'system',
}

export enum EmailTemplateKey {
  ORDER_CREATED = 'order_created',
  ORDER_PROCESSING = 'order_processing',
  ORDER_REJECTED = 'order_rejected',
  DAILY_REVENUE_REPORT = 'daily_revenue_report',
}

export enum EmailJobStatus {
  PENDING = 'pending',
  PROCESSING = 'processing',
  SENT = 'sent',
  FAILED = 'failed',
}

export enum ScheduledJobKey {
  DAILY_REVENUE_REPORT = 'daily_revenue_report',
}

export enum ScheduledJobStatus {
  RUNNING = 'running',
  SUCCESS = 'success',
  FAILED = 'failed',
}

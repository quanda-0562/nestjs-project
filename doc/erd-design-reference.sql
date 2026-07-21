-- NOTE:
-- This file is a design reference only.
-- It documents the original ERD idea and is not the runtime source of truth.
-- The active database schema is now defined by:
-- 1. TypeORM entities in src/database/entities
-- 2. Generated migrations in src/database/migrations
-- 3. The PostgreSQL schema applied to the local database
--
-- This SQL still reflects the earlier MySQL-oriented design and is kept for comparison/reference.
--
-- =======================================================
-- Ecommerce ERD SQL
-- Assumption:
-- - MySQL 8+
-- - Support auth with access token + refresh token
-- - Support logout blacklist and async email jobs per spec
-- =======================================================

-- =======================================================
-- 1. USERS
-- =======================================================
CREATE TABLE users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(100) NOT NULL UNIQUE,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    -- Role convention: 0 = admin, 1 = user
    role INT NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- =======================================================
-- 2. PRODUCTS
-- - Anh san pham duoc tach ra bang product_images
-- - attributes: thong so ky thuat linh hoat theo tung san pham
-- - deleted_at: soft delete cho admin
-- =======================================================
CREATE TABLE products (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    slug VARCHAR(255) NOT NULL UNIQUE,
    description TEXT,
    price DECIMAL(12, 2) NOT NULL,
    original_price DECIMAL(12, 2) NULL,
    stock_quantity INT NOT NULL DEFAULT 0,
    attributes JSON NULL,
    status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
    is_featured BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP NULL DEFAULT NULL,
    CONSTRAINT chk_products_price CHECK (price > 0),
    CONSTRAINT chk_products_original_price CHECK (original_price IS NULL OR original_price >= price),
    CONSTRAINT chk_products_stock CHECK (stock_quantity >= 0)
);

CREATE INDEX idx_products_status_deleted ON products(status, deleted_at);
CREATE INDEX idx_products_featured ON products(is_featured, deleted_at);
CREATE INDEX idx_products_price ON products(price);

-- =======================================================
-- 3. PRODUCT_IMAGES
-- - Luu nhieu anh cho 1 san pham
-- - Ho tro danh dau anh chinh va thu tu hien thi
-- =======================================================
CREATE TABLE product_images (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    product_id INT NOT NULL,
    image_url VARCHAR(500) NOT NULL,
    is_primary BOOLEAN NOT NULL DEFAULT FALSE,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_product_images_product
        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    CONSTRAINT chk_product_images_sort_order CHECK (sort_order >= 0)
);

CREATE INDEX idx_product_images_product_id ON product_images(product_id, sort_order);
CREATE INDEX idx_product_images_primary ON product_images(product_id, is_primary);

-- =======================================================
-- 4. USER_REFRESH_TOKENS
-- - Luu refresh token da hash
-- - Ho tro login tren nhieu thiet bi
-- =======================================================
CREATE TABLE user_refresh_tokens (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    token_hash VARCHAR(255) NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    revoked_at TIMESTAMP NULL DEFAULT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_refresh_token_hash (token_hash),
    CONSTRAINT fk_refresh_tokens_user
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX idx_refresh_tokens_user ON user_refresh_tokens(user_id, revoked_at, expires_at);

-- =======================================================
-- 5. ACCESS_TOKEN_BLACKLIST
-- - Dung cho chuc nang logout/thu hoi access token ngay lap tuc
-- - jti la JWT ID hoac ma dinh danh duy nhat cua access token
-- =======================================================
CREATE TABLE access_token_blacklist (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    jti VARCHAR(255) NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_blacklist_jti (jti),
    CONSTRAINT fk_blacklist_user
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX idx_blacklist_expires_at ON access_token_blacklist(expires_at);

-- =======================================================
-- 6. CART_ITEMS
-- - Khoa chinh kep tranh trung san pham trong gio
-- =======================================================
CREATE TABLE cart_items (
    user_id INT NOT NULL,
    product_id INT NOT NULL,
    quantity INT NOT NULL DEFAULT 1,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, product_id),
    CONSTRAINT fk_cart_user
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_cart_product
        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    CONSTRAINT chk_cart_quantity CHECK (quantity > 0)
);

CREATE INDEX idx_cart_product ON cart_items(product_id);

-- =======================================================
-- 7. ORDERS
-- - Chi ho tro COD theo spec hien tai
-- - Ly do huy / tu choi duoc luu trong order_status_histories.reason
-- =======================================================
CREATE TABLE orders (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    shipping_address TEXT NOT NULL,
    phone_number VARCHAR(20) NOT NULL,
    payment_method ENUM('COD') NOT NULL DEFAULT 'COD',
    total_amount DECIMAL(15, 2) NOT NULL,
    status ENUM('pending', 'processing', 'shipped', 'delivered', 'cancelled', 'rejected') NOT NULL DEFAULT 'pending',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_orders_user
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT chk_orders_total_amount CHECK (total_amount >= 0)
);

CREATE INDEX idx_orders_user_created_at ON orders(user_id, created_at DESC);
CREATE INDEX idx_orders_status_created_at ON orders(status, created_at DESC);
CREATE INDEX idx_orders_status_updated_at ON orders(status, updated_at DESC);

-- =======================================================
-- 8. ORDER_ITEMS
-- - Snapshot du lieu san pham tai thoi diem dat hang
-- - product_id van duoc giu de trace lich su
-- =======================================================
CREATE TABLE order_items (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    order_id BIGINT NOT NULL,
    product_id INT NOT NULL,
    product_name VARCHAR(255) NOT NULL,
    product_slug VARCHAR(255) NOT NULL,
    product_image VARCHAR(500) NULL,
    unit_price DECIMAL(12, 2) NOT NULL,
    quantity INT NOT NULL,
    item_total DECIMAL(15, 2) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_order_items_order
        FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    CONSTRAINT fk_order_items_product
        FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE NO ACTION,
    CONSTRAINT chk_order_items_price CHECK (unit_price > 0),
    CONSTRAINT chk_order_items_quantity CHECK (quantity > 0),
    CONSTRAINT chk_order_items_total CHECK (item_total >= 0)
);

CREATE INDEX idx_order_items_order_id ON order_items(order_id);
CREATE INDEX idx_order_items_product_id ON order_items(product_id);

-- =======================================================
-- 9. ORDER_STATUS_HISTORIES
-- - Theo doi lich su chuyen trang thai don hang
-- - changed_by_user_id co the la admin hoac user
-- - reason dung de luu ly do huy / tu choi / ghi chu khi doi trang thai
-- =======================================================
CREATE TABLE order_status_histories (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    order_id BIGINT NOT NULL,
    from_status ENUM('pending', 'processing', 'shipped', 'delivered', 'cancelled', 'rejected') NULL,
    to_status ENUM('pending', 'processing', 'shipped', 'delivered', 'cancelled', 'rejected') NOT NULL,
    reason TEXT NULL,
    changed_by_user_id INT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_order_status_history_order
        FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    CONSTRAINT fk_order_status_history_user
        FOREIGN KEY (changed_by_user_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX idx_order_status_histories_order_id ON order_status_histories(order_id, created_at DESC);

-- =======================================================
-- 10. EMAIL_JOBS
-- - Outbox / queue table cho gui mail bat dong bo
-- - aggregate_type + aggregate_id giup trace nghiep vu
-- =======================================================
CREATE TABLE email_jobs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    aggregate_type ENUM('order', 'system') NOT NULL,
    aggregate_id BIGINT NULL,
    recipient_email VARCHAR(150) NOT NULL,
    template_key ENUM('order_created', 'order_processing', 'order_rejected', 'daily_revenue_report') NOT NULL,
    payload JSON NOT NULL,
    status ENUM('pending', 'processing', 'sent', 'failed') NOT NULL DEFAULT 'pending',
    retry_count INT NOT NULL DEFAULT 0,
    last_error TEXT NULL,
    scheduled_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    processed_at TIMESTAMP NULL DEFAULT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_email_jobs_status_scheduled ON email_jobs(status, scheduled_at);

-- =======================================================
-- 11. SCHEDULED_JOB_LOGS
-- - Theo doi cron job gui bao cao doanh thu moi ngay
-- - Co the dung de tracking success/fail va debug
-- =======================================================
CREATE TABLE scheduled_job_logs (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    job_key ENUM('daily_revenue_report') NOT NULL,
    report_date DATE NOT NULL,
    status ENUM('running', 'success', 'failed') NOT NULL,
    started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    finished_at TIMESTAMP NULL DEFAULT NULL,
    summary JSON NULL,
    error_message TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_scheduled_job_logs_job_key_report_date (job_key, report_date)
);

CREATE INDEX idx_scheduled_job_logs_status_report_date ON scheduled_job_logs(status, report_date);

-- =======================================================
-- Ghi chu thiet ke
-- 1. Schema dang giu o muc don gian: khong tach category/brand thanh bang rieng.
-- 2. Khi dat hang / huy don / admin reject don, backend nen dung transaction.
-- 3. Refresh token va access token blacklist nen duoc cleanup bang cron job.
-- 4. Bao cao doanh thu ngay cho admin co the lay danh sach nguoi nhan tu users.role = 0.
-- 5. Cron 00:30 moi ngay nen tao email_jobs voi template_key = 'daily_revenue_report'
--    va payload gom report_date, total_revenue, delivered_orders, cancelled_orders.
-- =======================================================

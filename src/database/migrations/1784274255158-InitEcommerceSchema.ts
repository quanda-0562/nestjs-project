import { MigrationInterface, QueryRunner } from "typeorm";

export class InitEcommerceSchema1784274255158 implements MigrationInterface {
    name = 'InitEcommerceSchema1784274255158'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TYPE "public"."order_status_histories_from_status_enum" AS ENUM('pending', 'processing', 'shipped', 'delivered', 'cancelled', 'rejected')`);
        await queryRunner.query(`CREATE TYPE "public"."order_status_histories_to_status_enum" AS ENUM('pending', 'processing', 'shipped', 'delivered', 'cancelled', 'rejected')`);
        await queryRunner.query(`CREATE TABLE "order_status_histories" ("id" BIGSERIAL NOT NULL, "order_id" bigint NOT NULL, "from_status" "public"."order_status_histories_from_status_enum", "to_status" "public"."order_status_histories_to_status_enum" NOT NULL, "reason" text, "changed_by_user_id" integer, "created_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_28cee84c06f647cf7c806645b68" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "idx_order_status_histories_order_id" ON "order_status_histories" ("order_id", "created_at") `);
        await queryRunner.query(`CREATE TYPE "public"."orders_payment_method_enum" AS ENUM('COD')`);
        await queryRunner.query(`CREATE TYPE "public"."orders_status_enum" AS ENUM('pending', 'processing', 'shipped', 'delivered', 'cancelled', 'rejected')`);
        await queryRunner.query(`CREATE TABLE "orders" ("id" BIGSERIAL NOT NULL, "user_id" integer NOT NULL, "shipping_address" text NOT NULL, "phone_number" character varying(20) NOT NULL, "payment_method" "public"."orders_payment_method_enum" NOT NULL DEFAULT 'COD', "total_amount" numeric(15,2) NOT NULL, "status" "public"."orders_status_enum" NOT NULL DEFAULT 'pending', "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "chk_orders_total_amount" CHECK ("total_amount" >= 0), CONSTRAINT "PK_710e2d4957aa5878dfe94e4ac2f" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "idx_orders_status_updated_at" ON "orders" ("status", "updated_at") `);
        await queryRunner.query(`CREATE INDEX "idx_orders_status_created_at" ON "orders" ("status", "created_at") `);
        await queryRunner.query(`CREATE INDEX "idx_orders_user_created_at" ON "orders" ("user_id", "created_at") `);
        await queryRunner.query(`CREATE TABLE "order_items" ("id" BIGSERIAL NOT NULL, "order_id" bigint NOT NULL, "product_id" integer NOT NULL, "product_name" character varying(255) NOT NULL, "product_slug" character varying(255) NOT NULL, "product_image" character varying(500), "unit_price" numeric(12,2) NOT NULL, "quantity" integer NOT NULL, "item_total" numeric(15,2) NOT NULL, "created_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "chk_order_items_total" CHECK ("item_total" >= 0), CONSTRAINT "chk_order_items_quantity" CHECK ("quantity" > 0), CONSTRAINT "chk_order_items_price" CHECK ("unit_price" > 0), CONSTRAINT "PK_005269d8574e6fac0493715c308" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "idx_order_items_product_id" ON "order_items" ("product_id") `);
        await queryRunner.query(`CREATE INDEX "idx_order_items_order_id" ON "order_items" ("order_id") `);
        await queryRunner.query(`CREATE TABLE "product_images" ("id" BIGSERIAL NOT NULL, "product_id" integer NOT NULL, "image_url" character varying(500) NOT NULL, "is_primary" boolean NOT NULL DEFAULT false, "sort_order" integer NOT NULL DEFAULT '0', "created_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "chk_product_images_sort_order" CHECK ("sort_order" >= 0), CONSTRAINT "PK_1974264ea7265989af8392f63a1" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "idx_product_images_primary" ON "product_images" ("product_id", "is_primary") `);
        await queryRunner.query(`CREATE INDEX "idx_product_images_product_id" ON "product_images" ("product_id", "sort_order") `);
        await queryRunner.query(`CREATE TYPE "public"."products_status_enum" AS ENUM('active', 'inactive')`);
        await queryRunner.query(`CREATE TABLE "products" ("id" SERIAL NOT NULL, "name" character varying(255) NOT NULL, "slug" character varying(255) NOT NULL, "description" text, "price" numeric(12,2) NOT NULL, "original_price" numeric(12,2), "stock_quantity" integer NOT NULL DEFAULT '0', "attributes" jsonb, "status" "public"."products_status_enum" NOT NULL DEFAULT 'active', "is_featured" boolean NOT NULL DEFAULT false, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP, CONSTRAINT "UQ_464f927ae360106b783ed0b4106" UNIQUE ("slug"), CONSTRAINT "chk_products_stock" CHECK ("stock_quantity" >= 0), CONSTRAINT "chk_products_original_price" CHECK ("original_price" IS NULL OR "original_price" >= "price"), CONSTRAINT "chk_products_price" CHECK ("price" > 0), CONSTRAINT "PK_0806c755e0aca124e67c0cf6d7d" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "idx_products_price" ON "products" ("price") `);
        await queryRunner.query(`CREATE INDEX "idx_products_featured" ON "products" ("is_featured", "deleted_at") `);
        await queryRunner.query(`CREATE INDEX "idx_products_status_deleted" ON "products" ("status", "deleted_at") `);
        await queryRunner.query(`CREATE TABLE "cart_items" ("user_id" integer NOT NULL, "product_id" integer NOT NULL, "quantity" integer NOT NULL DEFAULT '1', "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "chk_cart_quantity" CHECK ("quantity" > 0), CONSTRAINT "PK_b2c6ebe6bd6f9a4e6bbd8ab082e" PRIMARY KEY ("user_id", "product_id"))`);
        await queryRunner.query(`CREATE INDEX "idx_cart_product" ON "cart_items" ("product_id") `);
        await queryRunner.query(`CREATE TABLE "user_refresh_tokens" ("id" BIGSERIAL NOT NULL, "user_id" integer NOT NULL, "token_hash" character varying(255) NOT NULL, "expires_at" TIMESTAMP NOT NULL, "revoked_at" TIMESTAMP, "created_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_c23fc42230f22896ef533cc752f" UNIQUE ("token_hash"), CONSTRAINT "PK_c5f5cf35bd8aabd1ebe9bb13409" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "idx_refresh_tokens_user" ON "user_refresh_tokens" ("user_id", "revoked_at", "expires_at") `);
        await queryRunner.query(`CREATE TABLE "users" ("id" SERIAL NOT NULL, "username" character varying(100) NOT NULL, "email" character varying(150) NOT NULL, "password_hash" character varying(255) NOT NULL, "role" integer NOT NULL DEFAULT '1', "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_fe0bb3f6520ee0469504521e710" UNIQUE ("username"), CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "access_token_blacklist" ("id" BIGSERIAL NOT NULL, "user_id" integer NOT NULL, "jti" character varying(255) NOT NULL, "expires_at" TIMESTAMP NOT NULL, "created_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_b178fcb50b9fb77e75d2d3361fa" UNIQUE ("jti"), CONSTRAINT "PK_eac1ba1b876ba21f76b4c7b2f5e" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "idx_blacklist_expires_at" ON "access_token_blacklist" ("expires_at") `);
        await queryRunner.query(`CREATE TYPE "public"."email_jobs_aggregate_type_enum" AS ENUM('order', 'system')`);
        await queryRunner.query(`CREATE TYPE "public"."email_jobs_template_key_enum" AS ENUM('order_created', 'order_processing', 'order_rejected', 'daily_revenue_report')`);
        await queryRunner.query(`CREATE TYPE "public"."email_jobs_status_enum" AS ENUM('pending', 'processing', 'sent', 'failed')`);
        await queryRunner.query(`CREATE TABLE "email_jobs" ("id" BIGSERIAL NOT NULL, "aggregate_type" "public"."email_jobs_aggregate_type_enum" NOT NULL, "aggregate_id" bigint, "recipient_email" character varying(150) NOT NULL, "template_key" "public"."email_jobs_template_key_enum" NOT NULL, "payload" jsonb NOT NULL, "status" "public"."email_jobs_status_enum" NOT NULL DEFAULT 'pending', "retry_count" integer NOT NULL DEFAULT '0', "last_error" text, "scheduled_at" TIMESTAMP NOT NULL, "processed_at" TIMESTAMP, "created_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_c4a8322f5296e18af4b61c95bd0" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "idx_email_jobs_status_scheduled" ON "email_jobs" ("status", "scheduled_at") `);
        await queryRunner.query(`CREATE TYPE "public"."scheduled_job_logs_job_key_enum" AS ENUM('daily_revenue_report')`);
        await queryRunner.query(`CREATE TYPE "public"."scheduled_job_logs_status_enum" AS ENUM('running', 'success', 'failed')`);
        await queryRunner.query(`CREATE TABLE "scheduled_job_logs" ("id" BIGSERIAL NOT NULL, "job_key" "public"."scheduled_job_logs_job_key_enum" NOT NULL, "report_date" date NOT NULL, "status" "public"."scheduled_job_logs_status_enum" NOT NULL, "started_at" TIMESTAMP NOT NULL, "finished_at" TIMESTAMP, "summary" jsonb, "error_message" text, "created_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "uq_scheduled_job_logs_job_key_report_date" UNIQUE ("job_key", "report_date"), CONSTRAINT "PK_0cbb93b99ab92b83c908f9ed87e" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "idx_scheduled_job_logs_status_report_date" ON "scheduled_job_logs" ("status", "report_date") `);
        await queryRunner.query(`ALTER TABLE "order_status_histories" ADD CONSTRAINT "FK_529791717165559256e8ed191fe" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "order_status_histories" ADD CONSTRAINT "FK_5c534995a5550bd156e3e8d2a75" FOREIGN KEY ("changed_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "orders" ADD CONSTRAINT "FK_a922b820eeef29ac1c6800e826a" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "order_items" ADD CONSTRAINT "FK_145532db85752b29c57d2b7b1f1" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "order_items" ADD CONSTRAINT "FK_9263386c35b6b242540f9493b00" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "product_images" ADD CONSTRAINT "FK_4f166bb8c2bfcef2498d97b4068" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "cart_items" ADD CONSTRAINT "FK_b7213c20c1ecdc6597abc8f1212" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "cart_items" ADD CONSTRAINT "FK_30e89257a105eab7648a35c7fce" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "user_refresh_tokens" ADD CONSTRAINT "FK_15ffbf3cf712c581611caf2130a" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "access_token_blacklist" ADD CONSTRAINT "FK_058eacce97693dd1398e0821df1" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "access_token_blacklist" DROP CONSTRAINT "FK_058eacce97693dd1398e0821df1"`);
        await queryRunner.query(`ALTER TABLE "user_refresh_tokens" DROP CONSTRAINT "FK_15ffbf3cf712c581611caf2130a"`);
        await queryRunner.query(`ALTER TABLE "cart_items" DROP CONSTRAINT "FK_30e89257a105eab7648a35c7fce"`);
        await queryRunner.query(`ALTER TABLE "cart_items" DROP CONSTRAINT "FK_b7213c20c1ecdc6597abc8f1212"`);
        await queryRunner.query(`ALTER TABLE "product_images" DROP CONSTRAINT "FK_4f166bb8c2bfcef2498d97b4068"`);
        await queryRunner.query(`ALTER TABLE "order_items" DROP CONSTRAINT "FK_9263386c35b6b242540f9493b00"`);
        await queryRunner.query(`ALTER TABLE "order_items" DROP CONSTRAINT "FK_145532db85752b29c57d2b7b1f1"`);
        await queryRunner.query(`ALTER TABLE "orders" DROP CONSTRAINT "FK_a922b820eeef29ac1c6800e826a"`);
        await queryRunner.query(`ALTER TABLE "order_status_histories" DROP CONSTRAINT "FK_5c534995a5550bd156e3e8d2a75"`);
        await queryRunner.query(`ALTER TABLE "order_status_histories" DROP CONSTRAINT "FK_529791717165559256e8ed191fe"`);
        await queryRunner.query(`DROP INDEX "public"."idx_scheduled_job_logs_status_report_date"`);
        await queryRunner.query(`DROP TABLE "scheduled_job_logs"`);
        await queryRunner.query(`DROP TYPE "public"."scheduled_job_logs_status_enum"`);
        await queryRunner.query(`DROP TYPE "public"."scheduled_job_logs_job_key_enum"`);
        await queryRunner.query(`DROP INDEX "public"."idx_email_jobs_status_scheduled"`);
        await queryRunner.query(`DROP TABLE "email_jobs"`);
        await queryRunner.query(`DROP TYPE "public"."email_jobs_status_enum"`);
        await queryRunner.query(`DROP TYPE "public"."email_jobs_template_key_enum"`);
        await queryRunner.query(`DROP TYPE "public"."email_jobs_aggregate_type_enum"`);
        await queryRunner.query(`DROP INDEX "public"."idx_blacklist_expires_at"`);
        await queryRunner.query(`DROP TABLE "access_token_blacklist"`);
        await queryRunner.query(`DROP TABLE "users"`);
        await queryRunner.query(`DROP INDEX "public"."idx_refresh_tokens_user"`);
        await queryRunner.query(`DROP TABLE "user_refresh_tokens"`);
        await queryRunner.query(`DROP INDEX "public"."idx_cart_product"`);
        await queryRunner.query(`DROP TABLE "cart_items"`);
        await queryRunner.query(`DROP INDEX "public"."idx_products_status_deleted"`);
        await queryRunner.query(`DROP INDEX "public"."idx_products_featured"`);
        await queryRunner.query(`DROP INDEX "public"."idx_products_price"`);
        await queryRunner.query(`DROP TABLE "products"`);
        await queryRunner.query(`DROP TYPE "public"."products_status_enum"`);
        await queryRunner.query(`DROP INDEX "public"."idx_product_images_product_id"`);
        await queryRunner.query(`DROP INDEX "public"."idx_product_images_primary"`);
        await queryRunner.query(`DROP TABLE "product_images"`);
        await queryRunner.query(`DROP INDEX "public"."idx_order_items_order_id"`);
        await queryRunner.query(`DROP INDEX "public"."idx_order_items_product_id"`);
        await queryRunner.query(`DROP TABLE "order_items"`);
        await queryRunner.query(`DROP INDEX "public"."idx_orders_user_created_at"`);
        await queryRunner.query(`DROP INDEX "public"."idx_orders_status_created_at"`);
        await queryRunner.query(`DROP INDEX "public"."idx_orders_status_updated_at"`);
        await queryRunner.query(`DROP TABLE "orders"`);
        await queryRunner.query(`DROP TYPE "public"."orders_status_enum"`);
        await queryRunner.query(`DROP TYPE "public"."orders_payment_method_enum"`);
        await queryRunner.query(`DROP INDEX "public"."idx_order_status_histories_order_id"`);
        await queryRunner.query(`DROP TABLE "order_status_histories"`);
        await queryRunner.query(`DROP TYPE "public"."order_status_histories_to_status_enum"`);
        await queryRunner.query(`DROP TYPE "public"."order_status_histories_from_status_enum"`);
    }

}

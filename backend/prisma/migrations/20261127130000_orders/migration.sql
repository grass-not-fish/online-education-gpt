CREATE TYPE "PurchaseKind" AS ENUM ('regular', 'group_buy', 'seckill');
CREATE TYPE "OrderStatus" AS ENUM ('pending_payment', 'pending_group', 'paid', 'cancelled', 'refunded');

CREATE TABLE "order_quotes" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "user_id" UUID NOT NULL,
  "course_id" UUID NOT NULL,
  "purchase_kind" "PurchaseKind" NOT NULL DEFAULT 'regular',
  "promotion_id" UUID,
  "group_id" UUID,
  "coupon_id" UUID,
  "original_price" BIGINT NOT NULL,
  "current_price" BIGINT NOT NULL,
  "discount_amount" BIGINT NOT NULL,
  "payable_amount" BIGINT NOT NULL,
  "expires_at" TIMESTAMPTZ(3) NOT NULL,
  "consumed_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "order_quotes_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "orders" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "order_no" VARCHAR(32) NOT NULL,
  "quote_id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "course_id" UUID NOT NULL,
  "purchase_kind" "PurchaseKind" NOT NULL DEFAULT 'regular',
  "promotion_id" UUID,
  "group_id" UUID,
  "coupon_id" UUID,
  "original_price" BIGINT NOT NULL,
  "current_price" BIGINT NOT NULL,
  "discount_amount" BIGINT NOT NULL,
  "payable_amount" BIGINT NOT NULL,
  "status" "OrderStatus" NOT NULL DEFAULT 'pending_payment',
  "expires_at" TIMESTAMPTZ(3),
  "paid_at" TIMESTAMPTZ(3),
  "refunded_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "orders_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "order_events" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "order_id" UUID NOT NULL,
  "from_status" "OrderStatus",
  "to_status" "OrderStatus" NOT NULL,
  "reason" VARCHAR(100) NOT NULL,
  "operator_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "order_events_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "idempotency_records" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "scope" VARCHAR(100) NOT NULL,
  "user_id" UUID NOT NULL,
  "key" VARCHAR(200) NOT NULL,
  "request_hash" CHAR(64) NOT NULL,
  "status_code" INTEGER,
  "response_body" JSONB,
  "expires_at" TIMESTAMPTZ(3) NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "idempotency_records_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "orders_order_no_key" ON "orders"("order_no");
CREATE UNIQUE INDEX "orders_quote_id_key" ON "orders"("quote_id");
CREATE UNIQUE INDEX "idempotency_records_scope_user_id_key_key" ON "idempotency_records"("scope", "user_id", "key");
CREATE INDEX "order_quotes_user_id_expires_at_idx" ON "order_quotes"("user_id", "expires_at");
CREATE INDEX "order_quotes_course_id_purchase_kind_idx" ON "order_quotes"("course_id", "purchase_kind");
CREATE INDEX "orders_user_id_created_at_idx" ON "orders"("user_id", "created_at");
CREATE INDEX "orders_status_expires_at_id_idx" ON "orders"("status", "expires_at", "id");
CREATE INDEX "order_events_order_id_created_at_idx" ON "order_events"("order_id", "created_at");
CREATE INDEX "idempotency_records_expires_at_idx" ON "idempotency_records"("expires_at");
CREATE UNIQUE INDEX "course_entitlements_active_user_course_key" ON "course_entitlements"("user_id", "course_id") WHERE "revoked_at" IS NULL;
CREATE UNIQUE INDEX "orders_active_user_course_key" ON "orders"("user_id", "course_id") WHERE "status" IN ('pending_payment', 'pending_group', 'paid');

ALTER TABLE "order_quotes" ADD CONSTRAINT "order_quotes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "order_quotes" ADD CONSTRAINT "order_quotes_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "order_quotes" ADD CONSTRAINT "order_quotes_coupon_id_fkey" FOREIGN KEY ("coupon_id") REFERENCES "user_coupons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "orders" ADD CONSTRAINT "orders_quote_id_fkey" FOREIGN KEY ("quote_id") REFERENCES "order_quotes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "orders" ADD CONSTRAINT "orders_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "orders" ADD CONSTRAINT "orders_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "orders" ADD CONSTRAINT "orders_coupon_id_fkey" FOREIGN KEY ("coupon_id") REFERENCES "user_coupons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "order_events" ADD CONSTRAINT "order_events_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "order_events" ADD CONSTRAINT "order_events_operator_id_fkey" FOREIGN KEY ("operator_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "idempotency_records" ADD CONSTRAINT "idempotency_records_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

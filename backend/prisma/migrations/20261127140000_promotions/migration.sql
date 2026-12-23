CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TYPE "PromotionType" AS ENUM ('group_buy', 'seckill');
CREATE TYPE "PromotionState" AS ENUM ('published', 'downlisted', 'cancelled');
CREATE TYPE "GroupStatus" AS ENUM ('forming', 'succeeded', 'failed');

CREATE TABLE "promotions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "course_id" UUID NOT NULL,
  "type" "PromotionType" NOT NULL,
  "price" BIGINT NOT NULL,
  "start_at" TIMESTAMPTZ(3) NOT NULL,
  "end_at" TIMESTAMPTZ(3) NOT NULL,
  "state" "PromotionState" NOT NULL DEFAULT 'published',
  "version" INTEGER NOT NULL DEFAULT 1,
  "cancelled_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "promotions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "promotions_price_check" CHECK (price > 0),
  CONSTRAINT "promotions_time_check" CHECK (start_at < end_at)
);

CREATE TABLE "group_buy_rules" (
  "promotion_id" UUID NOT NULL,
  "target_size" INTEGER NOT NULL,
  CONSTRAINT "group_buy_rules_pkey" PRIMARY KEY ("promotion_id"),
  CONSTRAINT "group_buy_target_check" CHECK (target_size >= 2)
);

CREATE TABLE "seckill_rules" (
  "promotion_id" UUID NOT NULL,
  "total_stock" INTEGER NOT NULL,
  "remaining_stock" INTEGER NOT NULL,
  CONSTRAINT "seckill_rules_pkey" PRIMARY KEY ("promotion_id"),
  CONSTRAINT "seckill_stock_check" CHECK (total_stock > 0 AND remaining_stock >= 0 AND remaining_stock <= total_stock)
);

CREATE TABLE "groups" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "promotion_id" UUID NOT NULL,
  "creator_id" UUID NOT NULL,
  "status" "GroupStatus" NOT NULL DEFAULT 'forming',
  "member_count" INTEGER NOT NULL DEFAULT 0,
  "expires_at" TIMESTAMPTZ(3) NOT NULL,
  "succeeded_at" TIMESTAMPTZ(3),
  "failed_at" TIMESTAMPTZ(3),
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "groups_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "groups_member_count_check" CHECK (member_count >= 0)
);

CREATE TABLE "group_members" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "group_id" UUID NOT NULL,
  "promotion_id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "order_id" UUID NOT NULL,
  "paid_at" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "group_members_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "promotions" ADD CONSTRAINT "promotions_no_course_overlap"
  EXCLUDE USING gist (
    course_id WITH =,
    tstzrange(start_at, end_at, '[)') WITH &&
  ) WHERE (cancelled_at IS NULL);

CREATE INDEX "promotions_state_start_at_end_at_idx" ON "promotions"("state", "start_at", "end_at");
CREATE INDEX "promotions_course_id_start_at_idx" ON "promotions"("course_id", "start_at");
CREATE INDEX "groups_promotion_id_status_expires_at_idx" ON "groups"("promotion_id", "status", "expires_at");
CREATE INDEX "groups_status_expires_at_id_idx" ON "groups"("status", "expires_at", "id");
CREATE UNIQUE INDEX "group_members_order_id_key" ON "group_members"("order_id");
CREATE UNIQUE INDEX "group_members_promotion_id_user_id_key" ON "group_members"("promotion_id", "user_id");
CREATE UNIQUE INDEX "group_members_group_id_user_id_key" ON "group_members"("group_id", "user_id");
CREATE INDEX "group_members_group_id_paid_at_idx" ON "group_members"("group_id", "paid_at");
CREATE UNIQUE INDEX "orders_promotion_id_user_id_key" ON "orders"("promotion_id", "user_id");

ALTER TABLE "promotions" ADD CONSTRAINT "promotions_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "group_buy_rules" ADD CONSTRAINT "group_buy_rules_promotion_id_fkey" FOREIGN KEY ("promotion_id") REFERENCES "promotions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "seckill_rules" ADD CONSTRAINT "seckill_rules_promotion_id_fkey" FOREIGN KEY ("promotion_id") REFERENCES "promotions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "groups" ADD CONSTRAINT "groups_promotion_id_fkey" FOREIGN KEY ("promotion_id") REFERENCES "promotions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "groups" ADD CONSTRAINT "groups_creator_id_fkey" FOREIGN KEY ("creator_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "group_members" ADD CONSTRAINT "group_members_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "groups"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "group_members" ADD CONSTRAINT "group_members_promotion_id_fkey" FOREIGN KEY ("promotion_id") REFERENCES "promotions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "group_members" ADD CONSTRAINT "group_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "group_members" ADD CONSTRAINT "group_members_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "order_quotes" ADD CONSTRAINT "order_quotes_promotion_id_fkey" FOREIGN KEY ("promotion_id") REFERENCES "promotions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "order_quotes" ADD CONSTRAINT "order_quotes_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "groups"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "orders" ADD CONSTRAINT "orders_promotion_id_fkey" FOREIGN KEY ("promotion_id") REFERENCES "promotions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "orders" ADD CONSTRAINT "orders_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "groups"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

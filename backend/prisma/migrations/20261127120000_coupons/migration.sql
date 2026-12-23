CREATE TYPE "UserCouponStatus" AS ENUM ('unused', 'used', 'restored', 'invalidated');

CREATE TABLE "coupon_templates" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" VARCHAR(40) NOT NULL,
    "amount" BIGINT NOT NULL,
    "start_at" TIMESTAMPTZ(3) NOT NULL,
    "end_at" TIMESTAMPTZ(3) NOT NULL,
    "total_quantity" INTEGER NOT NULL,
    "per_user_limit" INTEGER NOT NULL DEFAULT 1,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "activation_version" INTEGER NOT NULL DEFAULT 0,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "coupon_templates_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "coupon_templates_amount_check" CHECK ("amount" > 0 AND "amount" <= 9007199254740991),
    CONSTRAINT "coupon_templates_interval_check" CHECK ("end_at" > "start_at"),
    CONSTRAINT "coupon_templates_quantity_check" CHECK ("total_quantity" > 0),
    CONSTRAINT "coupon_templates_per_user_limit_check" CHECK ("per_user_limit" = 1),
    CONSTRAINT "coupon_templates_versions_check" CHECK ("activation_version" >= 0 AND "version" > 0)
);

CREATE TABLE "coupon_template_courses" (
    "template_id" UUID NOT NULL,
    "course_id" UUID NOT NULL,
    CONSTRAINT "coupon_template_courses_pkey" PRIMARY KEY ("template_id", "course_id")
);

CREATE TABLE "user_coupons" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "template_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "activation_version" INTEGER NOT NULL,
    "status" "UserCouponStatus" NOT NULL DEFAULT 'unused',
    "claimed_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "used_at" TIMESTAMPTZ(3),
    "order_id" UUID,
    CONSTRAINT "user_coupons_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "user_coupons_activation_version_check" CHECK ("activation_version" > 0),
    CONSTRAINT "user_coupons_used_state_check" CHECK (("status" = 'used') = ("used_at" IS NOT NULL AND "order_id" IS NOT NULL))
);

CREATE INDEX "coupon_templates_enabled_start_at_end_at_idx" ON "coupon_templates"("enabled", "start_at", "end_at");
CREATE INDEX "coupon_template_courses_course_id_idx" ON "coupon_template_courses"("course_id");
CREATE UNIQUE INDEX "user_coupons_template_id_user_id_activation_version_key" ON "user_coupons"("template_id", "user_id", "activation_version");
CREATE INDEX "user_coupons_user_id_status_claimed_at_idx" ON "user_coupons"("user_id", "status", "claimed_at");
CREATE INDEX "user_coupons_template_id_activation_version_status_idx" ON "user_coupons"("template_id", "activation_version", "status");
CREATE INDEX "user_coupons_order_id_idx" ON "user_coupons"("order_id");

ALTER TABLE "coupon_template_courses" ADD CONSTRAINT "coupon_template_courses_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "coupon_templates"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "coupon_template_courses" ADD CONSTRAINT "coupon_template_courses_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "user_coupons" ADD CONSTRAINT "user_coupons_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "coupon_templates"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "user_coupons" ADD CONSTRAINT "user_coupons_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

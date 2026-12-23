-- CreateEnum
CREATE TYPE "EntitlementSource" AS ENUM ('regular_purchase', 'group_buy', 'seckill');

-- CreateTable
CREATE TABLE "course_entitlements" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "course_id" UUID NOT NULL,
    "source" "EntitlementSource" NOT NULL,
    "source_order_id" UUID NOT NULL,
    "granted_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" TIMESTAMPTZ(3),
    CONSTRAINT "course_entitlements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "learning_records" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "course_id" UUID NOT NULL,
    "last_chapter_id" UUID,
    "last_visited_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ(3),
    CONSTRAINT "learning_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "learning_visits" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "record_id" UUID NOT NULL,
    "chapter_id" UUID NOT NULL,
    "first_visited_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "learning_visits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "course_favorites" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "course_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "course_favorites_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "course_entitlements_user_id_course_id_idx" ON "course_entitlements"("user_id", "course_id");
CREATE INDEX "course_entitlements_source_order_id_idx" ON "course_entitlements"("source_order_id");
CREATE UNIQUE INDEX "course_entitlements_effective_unique" ON "course_entitlements"("user_id", "course_id") WHERE "revoked_at" IS NULL;
CREATE UNIQUE INDEX "learning_records_user_id_course_id_key" ON "learning_records"("user_id", "course_id");
CREATE INDEX "learning_records_user_id_last_visited_at_idx" ON "learning_records"("user_id", "last_visited_at");
CREATE UNIQUE INDEX "learning_visits_record_id_chapter_id_key" ON "learning_visits"("record_id", "chapter_id");
CREATE INDEX "learning_visits_chapter_id_idx" ON "learning_visits"("chapter_id");
CREATE UNIQUE INDEX "course_favorites_user_id_course_id_key" ON "course_favorites"("user_id", "course_id");
CREATE INDEX "course_favorites_user_id_created_at_idx" ON "course_favorites"("user_id", "created_at");

ALTER TABLE "course_entitlements" ADD CONSTRAINT "course_entitlements_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "course_entitlements" ADD CONSTRAINT "course_entitlements_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "learning_records" ADD CONSTRAINT "learning_records_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "learning_records" ADD CONSTRAINT "learning_records_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "learning_records" ADD CONSTRAINT "learning_records_last_chapter_id_fkey" FOREIGN KEY ("last_chapter_id") REFERENCES "chapters"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "learning_visits" ADD CONSTRAINT "learning_visits_record_id_fkey" FOREIGN KEY ("record_id") REFERENCES "learning_records"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "learning_visits" ADD CONSTRAINT "learning_visits_chapter_id_fkey" FOREIGN KEY ("chapter_id") REFERENCES "chapters"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "course_favorites" ADD CONSTRAINT "course_favorites_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "course_favorites" ADD CONSTRAINT "course_favorites_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

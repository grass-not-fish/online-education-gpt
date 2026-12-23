CREATE TYPE "CourseType" AS ENUM ('video', 'audio', 'article');
CREATE TYPE "CourseStatus" AS ENUM ('draft', 'published', 'downlisted');

CREATE TABLE "courses" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "title" VARCHAR(40) NOT NULL,
    "type" "CourseType" NOT NULL,
    "cover_file_id" UUID,
    "summary" VARCHAR(500) NOT NULL,
    "description_html" TEXT NOT NULL,
    "instructor" VARCHAR(100) NOT NULL,
    "original_price" INTEGER NOT NULL,
    "sale_price" INTEGER NOT NULL,
    "status" "CourseStatus" NOT NULL DEFAULT 'draft',
    "type_locked" BOOLEAN NOT NULL DEFAULT false,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "courses_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "courses_title_length_check" CHECK (char_length("title") BETWEEN 1 AND 40),
    CONSTRAINT "courses_price_check" CHECK ("original_price" > 0 AND "sale_price" > 0 AND "sale_price" <= "original_price"),
    CONSTRAINT "courses_version_check" CHECK ("version" > 0)
);

CREATE TABLE "chapters" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "course_id" UUID NOT NULL,
    "title" VARCHAR(60) NOT NULL,
    "order_no" INTEGER NOT NULL,
    "type" "CourseType" NOT NULL,
    "media_file_id" UUID,
    "content_html" TEXT,
    "archived_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    CONSTRAINT "chapters_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "chapters_title_length_check" CHECK (char_length("title") BETWEEN 1 AND 60),
    CONSTRAINT "chapters_order_check" CHECK ("order_no" > 0),
    CONSTRAINT "chapters_content_check" CHECK (
      ("type" = 'article' AND "content_html" IS NOT NULL AND "media_file_id" IS NULL)
      OR ("type" IN ('video', 'audio') AND "media_file_id" IS NOT NULL AND "content_html" IS NULL)
    )
);

CREATE INDEX "courses_status_created_at_idx" ON "courses"("status", "created_at");
CREATE UNIQUE INDEX "chapters_course_id_order_no_key" ON "chapters"("course_id", "order_no");
CREATE INDEX "chapters_course_id_archived_at_order_no_idx" ON "chapters"("course_id", "archived_at", "order_no");

ALTER TABLE "courses" ADD CONSTRAINT "courses_cover_file_id_fkey" FOREIGN KEY ("cover_file_id") REFERENCES "upload_files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "chapters" ADD CONSTRAINT "chapters_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "chapters" ADD CONSTRAINT "chapters_media_file_id_fkey" FOREIGN KEY ("media_file_id") REFERENCES "upload_files"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

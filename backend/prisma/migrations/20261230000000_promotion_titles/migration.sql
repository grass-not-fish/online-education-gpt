ALTER TABLE "promotions" ADD COLUMN "title" TEXT;

UPDATE "promotions" AS promotion
SET "title" = course."title"
FROM "courses" AS course
WHERE promotion."course_id" = course."id";

ALTER TABLE "promotions" ALTER COLUMN "title" SET NOT NULL;
ALTER TABLE "promotions" ADD CONSTRAINT "promotions_title_check"
  CHECK (length(btrim("title")) BETWEEN 1 AND 100);

ALTER TABLE "chapters" DROP CONSTRAINT "chapters_order_check";
WITH archived AS (
  SELECT "id", -ROW_NUMBER() OVER (
    PARTITION BY "course_id" ORDER BY "archived_at", "id"
  ) AS position
  FROM "chapters" WHERE "archived_at" IS NOT NULL
)
UPDATE "chapters" SET "order_no" = archived.position
FROM archived WHERE "chapters"."id" = archived."id";
ALTER TABLE "chapters" ADD CONSTRAINT "chapters_order_check" CHECK (
  ("archived_at" IS NULL AND "order_no" > 0) OR
  ("archived_at" IS NOT NULL AND "order_no" < 0)
);

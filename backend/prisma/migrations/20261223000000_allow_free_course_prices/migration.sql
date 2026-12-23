ALTER TABLE "courses" DROP CONSTRAINT "courses_price_check";

ALTER TABLE "courses"
  ADD CONSTRAINT "courses_price_check"
  CHECK ("original_price" >= 0 AND "sale_price" >= 0 AND "sale_price" <= "original_price");

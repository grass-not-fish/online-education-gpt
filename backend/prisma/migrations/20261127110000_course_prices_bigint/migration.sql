ALTER TABLE "courses"
  ALTER COLUMN "original_price" TYPE BIGINT,
  ALTER COLUMN "sale_price" TYPE BIGINT,
  ADD CONSTRAINT "courses_price_json_range_check" CHECK ("original_price" <= 9007199254740991);

DROP INDEX "user_coupons_order_id_idx";
CREATE UNIQUE INDEX "user_coupons_order_id_key" ON "user_coupons"("order_id");

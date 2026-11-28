CREATE INDEX "verification_records_submitted_by_idx" ON "verification_records"("submitted_by");
CREATE INDEX "verification_records_reviewer_id_idx" ON "verification_records"("reviewer_id");
CREATE INDEX "order_items_order_id_idx" ON "order_items"("order_id");
CREATE INDEX "stock_movements_listing_id_idx" ON "stock_movements"("listing_id");
CREATE INDEX "stock_movements_actor_id_idx" ON "stock_movements"("actor_id");

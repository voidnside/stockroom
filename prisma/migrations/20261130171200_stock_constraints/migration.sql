-- Defense in depth: application logic refuses negative stock, and these
-- constraints make it impossible at the database level too.
ALTER TABLE "Product"
  ADD CONSTRAINT "Product_quantity_non_negative" CHECK ("quantity" >= 0);

ALTER TABLE "Product"
  ADD CONSTRAINT "Product_threshold_non_negative" CHECK ("lowStockThreshold" >= 0);

-- The ledger is append-only and every row records a real change.
ALTER TABLE "StockMovement"
  ADD CONSTRAINT "StockMovement_delta_non_zero" CHECK ("delta" <> 0);

ALTER TABLE "StockMovement"
  ADD CONSTRAINT "StockMovement_quantity_after_non_negative" CHECK ("quantityAfter" >= 0);

-- Refine the ledger constraint: a real adjustment is never zero, but a
-- product may be registered with an opening balance of 0 — that INITIAL
-- row documents the registration rather than a change.
ALTER TABLE "StockMovement" DROP CONSTRAINT "StockMovement_delta_non_zero";

ALTER TABLE "StockMovement"
  ADD CONSTRAINT "StockMovement_delta_non_zero"
  CHECK ("delta" <> 0 OR "reason" = 'INITIAL');

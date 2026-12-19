-- Additive soft-archive support for cancelled admin orders.
-- Apply once, after confirming the orders table does not already have archived_at.
-- Existing orders remain unchanged and start with archived_at = NULL.
ALTER TABLE orders
  ADD COLUMN archived_at TIMESTAMP NULL DEFAULT NULL AFTER status;

-- TiDB resolves indexes separately from columns added in the same ALTER.
ALTER TABLE orders
  ADD KEY idx_orders_archived_created (archived_at, created_at);

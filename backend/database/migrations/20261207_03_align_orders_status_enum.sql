-- Review package only. Do not run until the live enum and backup are approved.
-- Keep the existing 'placed' value and default; add backend-supported states.
-- No order status is converted by this migration.
ALTER TABLE orders
  MODIFY COLUMN status
    ENUM('placed','pending','confirmed','processing','shipped','delivered','cancelled')
    NOT NULL DEFAULT 'placed';

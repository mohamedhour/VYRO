-- Review package only. Do not run until the live schema and backup are approved.
-- Existing product quantities remain in products.stock; this column is NULL
-- until verified size-specific quantities are entered by an authorized admin.
ALTER TABLE products
  ADD COLUMN stock_by_size JSON NULL AFTER colors;

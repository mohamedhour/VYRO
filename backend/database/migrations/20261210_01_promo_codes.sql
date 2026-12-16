-- VYRO promo codes: additive schema for admin management and transactional checkout.
-- One-time migration: inspect the target orders columns/tables before applying;
-- this ALTER is intentionally not rerunnable and must not be blindly retried.
-- Take a restorable backup and confirm the orders.id type/engine first.
-- This migration preserves existing orders; prior orders receive discount_amount = 0.

ALTER TABLE orders
  ADD COLUMN promo_code VARCHAR(32) NULL AFTER subtotal;

-- TiDB requires the referenced column to exist before positioning another
-- column after it, so add discount_amount in a separate ALTER statement.
ALTER TABLE orders
  ADD COLUMN discount_amount INT UNSIGNED NOT NULL DEFAULT 0 AFTER promo_code;

CREATE TABLE IF NOT EXISTS promo_codes (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  code VARCHAR(32) NOT NULL,
  discount_type ENUM('percentage','fixed') NOT NULL,
  discount_value DECIMAL(9,2) NOT NULL,
  max_total_uses INT UNSIGNED NULL,
  max_uses_per_customer INT UNSIGNED NULL,
  min_order_amount INT UNSIGNED NOT NULL DEFAULT 0,
  starts_at DATETIME NULL,
  expires_at DATETIME NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 0,
  deleted_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_promo_codes_code (code),
  KEY idx_promo_codes_active_dates (is_active, starts_at, expires_at),
  KEY idx_promo_codes_deleted (deleted_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS promo_code_redemptions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  promo_code_id BIGINT UNSIGNED NOT NULL,
  order_id INT UNSIGNED NOT NULL,
  customer_key CHAR(64) NOT NULL,
  discount_amount INT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_promo_redemptions_order (order_id),
  KEY idx_promo_redemptions_code_customer (promo_code_id, customer_key),
  KEY idx_promo_redemptions_created (created_at),
  CONSTRAINT fk_promo_redemptions_code FOREIGN KEY (promo_code_id)
    REFERENCES promo_codes(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT fk_promo_redemptions_order FOREIGN KEY (order_id)
    REFERENCES orders(id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Preserve the existing storefront codes and their established terms.
-- Existing HOUR pre-checkout reservations remain enforced from app_state by the new checkout path.
INSERT INTO promo_codes (code, discount_type, discount_value, max_total_uses, max_uses_per_customer, min_order_amount, is_active)
VALUES
  ('VYRO10', 'percentage', 10, NULL, NULL, 0, 1),
  ('VYRO15', 'percentage', 15, NULL, NULL, 1501, 1),
  ('HOUR', 'percentage', 10, 20, 1, 0, 1)
ON DUPLICATE KEY UPDATE code = VALUES(code);

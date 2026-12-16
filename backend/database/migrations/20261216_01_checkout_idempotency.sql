-- Additive schema for durable checkout retries.
-- Review the live schema and backup before applying. This migration is not executed automatically.
CREATE TABLE IF NOT EXISTS checkout_idempotency (
  scope_hash CHAR(64) NOT NULL,
  key_hash CHAR(64) NOT NULL,
  payload_hash CHAR(64) NOT NULL,
  claim_token CHAR(36) NULL,
  order_id INT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (scope_hash, key_hash),
  KEY idx_checkout_idempotency_order (order_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

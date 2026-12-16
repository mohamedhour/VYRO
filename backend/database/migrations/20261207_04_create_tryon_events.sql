-- Review package only. Do not run until the live schema and endpoint are approved.
-- Stores actual VYRO Fit events; product_ids is the exact selected ID list.
CREATE TABLE IF NOT EXISTS tryon_events (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NULL,
  product_ids JSON NOT NULL COMMENT 'Product IDs selected for this try-on event',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_tryon_events_user (user_id),
  CONSTRAINT fk_tryon_events_user
    FOREIGN KEY (user_id) REFERENCES users(id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

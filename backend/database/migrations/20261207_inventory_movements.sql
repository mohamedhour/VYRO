CREATE TABLE IF NOT EXISTS inventory_movements (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  product_id VARCHAR(60) NOT NULL,
  product_name VARCHAR(150) NOT NULL,
  variant VARCHAR(40) NULL,
  movement_type ENUM('add','remove','set','sale') NOT NULL,
  quantity_change INT NOT NULL,
  previous_quantity INT UNSIGNED NOT NULL,
  new_quantity INT UNSIGNED NOT NULL,
  reason VARCHAR(80) NOT NULL,
  note VARCHAR(500) NULL,
  admin_id INT UNSIGNED NULL,
  admin_name VARCHAR(150) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_inventory_movements_product (product_id),
  KEY idx_inventory_movements_created (created_at),
  KEY idx_inventory_movements_admin (admin_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

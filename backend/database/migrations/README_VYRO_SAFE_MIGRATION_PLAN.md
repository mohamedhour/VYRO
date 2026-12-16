# VYRO Safe Migration Package — Human Review Only

**Status: prepared, not applied.** These files were added for review. No database connection or SQL execution was performed while preparing this package. No existing application files were changed.

## Migration order

1. `20261207_01_add_products_stock_by_size.sql`
2. `20261207_02_add_users_is_admin.sql`
3. `20261207_03_align_orders_status_enum.sql`
4. `20261207_04_create_tryon_events.sql`

Apply each only after the corresponding manual approval checkpoint below. The order-status migration keeps `placed` as the default and does not convert existing orders. The try-on table depends on the existing `users` table, not on the admin flag.

## Backup warning

A logical backup is reported at:

`C:\Users\HP 830G6\Documents\VYRO-Database-Backups\vyro_db_20261207_230914.sql`

The file passed structural checks, but **restoration has NOT been tested**. Do not describe it as a fully verified or restore-tested backup, and do not treat it as a proven recovery path. Before any database migration is executed, a human must explicitly decide whether to test restoration in a unique temporary database or accept the untested-restore risk. Record that decision; file presence and structural checks alone are not approval.

## Prior read-only audit snapshot

The preceding live audit found 11 products with 110 aggregate stock units and valid size lists, but no `stock_by_size` column or separate size/variant inventory table. The users table had no `is_admin` column and no rows. The orders table had no rows and used `ENUM('placed','processing','shipped','delivered','cancelled') NOT NULL DEFAULT 'placed'`. The `tryon_events` table was absent.

This package does not reconnect to the database. Reconfirm every precondition immediately before applying any file.

## 1. Add nullable per-size stock storage

File: `20261207_01_add_products_stock_by_size.sql`

```sql
ALTER TABLE products
  ADD COLUMN stock_by_size JSON NULL AFTER colors;
```

**Preconditions:** `products` exists; `colors` exists; `stock_by_size` is absent; the logical backup file is present and has passed structural checks. Restoration has NOT been tested; obtain the explicit human risk decision described above before any migration. Do not run the old `20261121_stock_by_size.sql`: it contains example values and changes aggregate stock.

**Effect:** Adds a nullable field only. Existing `products.stock` quantities are not changed. Existing rows will have `stock_by_size = NULL`; no quantities are divided among sizes.

**Post-change verification:**

```sql
SELECT COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'products'
  AND COLUMN_NAME = 'stock_by_size';

SELECT COUNT(*) AS product_count,
       SUM(stock_by_size IS NULL) AS aggregate_only_count,
       COALESCE(SUM(stock), 0) AS aggregate_stock_units
FROM products;
```

Compare `aggregate_stock_units` with the value recorded immediately before the migration. The prior audit value was 110; remeasure before applying.

**Rollback limits:** Dropping this column loses every size map written after migration and is not safe if any maps have been populated. Check with this read-only query:

```sql
SELECT COUNT(*) AS products_with_size_maps
FROM products
WHERE stock_by_size IS NOT NULL;
```

Only consider rollback when the result is zero and the application has not begun relying on size-specific counts. DDL may need a metadata lock or table work.

## 2. Add the admin flag

File: `20261207_02_add_users_is_admin.sql`

```sql
ALTER TABLE users
  ADD COLUMN is_admin TINYINT(1) NOT NULL DEFAULT 0 AFTER password_hash;
```

**Preconditions:** `users` exists; `password_hash` exists; `is_admin` is absent. Keep the default at zero. This migration must not grant admin access to every user.

**Effect:** Adds the authorization flag with the non-admin default. It does not create or promote an account. Registration inserts no `is_admin` value, so new accounts remain non-admin by default.

### First-admin procedure — separate manual checkpoint

The prior audit found zero user rows. After the schema change, create the intended owner account through the normal registration flow. Then independently verify the exact account ID and email with the owner. **Pause for explicit human confirmation of that exact account before promotion.** Do not put a password in a command-line argument.

Only after that confirmation, a database operator can use this parameterized, one-account statement and bind the verified ID and email:

```sql
UPDATE users
SET is_admin = 1
WHERE id = ?
  AND email = ?
  AND is_admin = 0;

SELECT ROW_COUNT() AS promoted_rows;
```

Continue only if `promoted_rows` is exactly 1. The registration route creates a normal user; this guarded update promotes only the confirmed account. `requireAdmin()` remains in place and continues checking `is_admin` on every protected request.

The existing `backend/scripts/create-admin.js` takes the password from command-line arguments; do not use it unchanged. The old migration comment references `database/create-admin.php`, which is not present in this checkout. Do not use the cloud bootstrap script for the local database.

**Post-change verification:**

```sql
SELECT COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, COLUMN_DEFAULT
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'users'
  AND COLUMN_NAME = 'is_admin';

SELECT COUNT(*) AS user_count,
       COALESCE(SUM(is_admin = 1), 0) AS admin_count,
       COALESCE(SUM(is_admin = 0), 0) AS non_admin_count
FROM users;
```

Do not return account identities in verification output. After bootstrap, confirm that only the intended owner account is an admin.

**Rollback limits:** Dropping `is_admin` removes the admin assignment and makes the current `requireAdmin()` query fail. Do not drop it as a routine rollback. Reverting the flag requires a separate, human-approved account-level decision.

## 3. Align order status values without converting records

File: `20261207_03_align_orders_status_enum.sql`

```sql
ALTER TABLE orders
  MODIFY COLUMN status
    ENUM('placed','pending','confirmed','processing','shipped','delivered','cancelled')
    NOT NULL DEFAULT 'placed';
```

**Preconditions:** Confirm the current enum still matches the audited definition and review grouped status counts. The target enum must retain every currently stored value.

**Effect:** Adds `pending` and `confirmed`, preserves `placed` and its default, and leaves each existing status unchanged. This avoids the `UPDATE orders SET status = 'pending' WHERE status = 'placed'` in `002_admin_dashboard.sql`.

**Post-change verification:**

```sql
SELECT COLUMN_TYPE, COLUMN_DEFAULT
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'orders'
  AND COLUMN_NAME = 'status';

SELECT status, COUNT(*) AS order_count
FROM orders
GROUP BY status
ORDER BY status;
```

Capture the grouped counts before and after; they should match.

**Rollback limits:** Reverting to the previous enum is safe only if no rows use `pending` or `confirmed`. If either value has been stored, retain the wider enum rather than coercing or deleting order states. DDL may require a metadata lock or table work.

## 4. Add try-on event storage

File: `20261207_04_create_tryon_events.sql`

The backend’s `POST /api/tryon-events/log.php` writes `user_id` (nullable for anonymous use) and a JSON `product_ids` array. `GET /api/admin/tryon-stats.php` reads `product_ids` and counts actual product IDs. The table follows the project’s unsigned user ID, InnoDB, timestamp, index, and foreign-key conventions. No product foreign key is used because product IDs are stored in a JSON array.

```sql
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
```

**Preconditions:** `users.id` exists as `INT UNSIGNED`; `tryon_events` is absent or has been verified identical; the event endpoint and statistics feature are still required.

**Effect:** Creates an empty event table. It does not add event rows or change user records. Deleting a user retains their event rows and sets `user_id` to null.

**Post-change verification:**

```sql
SELECT TABLE_NAME, ENGINE
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'tryon_events';

SELECT COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE
FROM information_schema.COLUMNS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'tryon_events'
ORDER BY ORDINAL_POSITION;

SHOW INDEX FROM tryon_events;
```

**Rollback limits:** Dropping the table discards try-on event history collected after creation. Do not drop it after the endpoint begins logging real events without a separate retention decision and backup.

## Product detail display correction proposal

In `ProductDetailModal.tsx`, the current `product.stockBySize?.[activeSize] ?? product.stock` fallback treats aggregate stock as if it were the selected size’s stock. The low-stock message then says that quantity is “left in size,” and the size selectors can label a size sold out using the same fallback.

Proposed UI correction, not applied here:

- When a verified `stockBySize` map exists, show its per-size quantity/status.
- When the map is null and aggregate stock is greater than zero, show `{product.stock} units total`, using that specific product’s actual aggregate stock. Do not claim that a selected size is available or show aggregate stock as the quantity remaining in that size.
- When aggregate stock is zero, show that the product is globally out of stock and disable ordering. Do not infer individual size availability from aggregate stock.
- Show size-specific availability only when verified `stock_by_size` quantities exist. Keep size selection for fit/order details and preserve the current VYRO styling.

## Checkout and inventory behavior

In `/api/orders/create.php`, the backend locks each referenced product row and first checks the sum of requested quantity against aggregate `stock`. If `stock_by_size` is non-null, it validates the selected size quantities and updates the map plus aggregate stock. If the map is null, it skips per-size quantity validation, decrements only aggregate `stock`, and records the movement with a null variant. The selected size is still stored on `order_items`.

Therefore all selected sizes share one aggregate stock pool while `stock_by_size` is null. The transaction and row lock protect that total from concurrent overselling of the aggregate count, but they cannot prevent selling more units of one physical size than exist. The storefront may also mislead customers by showing the total as size-specific stock. Do not fill size maps with estimated or evenly divided values.

## Manual approval checkpoints

1. Verify the backup path and decide whether to test restoration in a unique temporary database. The current backup passed structural checks, but restoration has **NOT** been tested. Before any migration, record an explicit human decision accepting the untested-restore risk, unless a separate restore test has been completed and its result reviewed.
2. Reconfirm the live schema and migration preconditions immediately before applying each file.
3. Approve the four schema changes individually; do not run `002_admin_dashboard.sql` wholesale because it converts existing `placed` orders and also bundles unrelated changes.
4. Create the owner account through normal registration, then explicitly confirm its exact identity before running the one-row admin promotion.
5. Record pre/post aggregate stock totals and order-status counts. Stop if they differ unexpectedly.
6. Review the ProductDetailModal correction before claiming per-size availability.

No SQL in this package has been executed. No admin account has been created or promoted.

# Database model and schema workflow

VYRO uses MySQL-compatible SQL through `mysql2` in Node mode and TiDB Cloud's serverless driver in Worker mode. `backend/database/schema.sql` describes a fresh database. It is not an upgrade script: `CREATE TABLE IF NOT EXISTS` will not add columns to tables that already exist.

## Main relationships

```text
categories 1 ── * products 1 ── * order_items * ── 1 orders * ── 0..1 users
users 1 ── * wishlist * ── 1 products
users 1 ── * saved_looks 1 ── * look_items * ── 1 products
users 0..1 ── * tryon_events
promo_codes 1 ── * promo_code_redemptions 1 ── 1 orders
products ── inventory_movements (product ID and product-name snapshot; no FK)
```

- `categories` organizes `products`; category deletion is restricted while products reference it.
- `products.stock` stores aggregate units. `stock_by_size` is nullable JSON; only verified maps represent per-size stock.
- `orders` snapshots customer/address and financial fields. `user_id` is nullable for guest checkout and becomes NULL if the account is removed.
- `order_items` snapshots product name, size, unit price, and line total so order history is stable.
- `inventory_movements` records stock adjustment/sale history and an administrator name snapshot. It deliberately has no foreign key to products/users, preserving audit history if related records change.
- `promo_code_redemptions` records the order and discount; a unique order key prevents more than one recorded redemption for an order.
- `app_state` stores durable application state used by Worker flows; `app_uploads` stores validated product/try-on images when Worker filesystem storage is unavailable.

## Fresh database vs existing database

1. Review `schema.sql` and create a new, empty local database specifically for development/testing.
2. Apply the schema to that empty database only.
3. Load `seed.sql` only if sample catalog content is wanted. It is not a production seed and initializes products with zero stock.
4. Do not replay migrations on top of the fresh schema. Migrations are intended for specific existing-schema states and may contain `ALTER` or data-changing statements.
5. For an existing database, inspect columns, indexes, constraints, and data first; create a verified backup; select only a migration whose preconditions match; obtain database-owner approval; then execute via a separately controlled migration process.

Never run `20261121_stock_by_size.sql` as-is: it contains example quantity updates. The safe migration-plan README notes the current backup passed structural checks but has not been restore-tested. A human must explicitly accept that risk before any migration.

No database connection, SQL execution, data change, or migration was performed while preparing this documentation.

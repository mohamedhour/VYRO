# VYRO backend

`server.js` is the Node.js entry point for catalog, account, order, inventory, promotion-management, and administrator APIs. The root `server.ts` imports this Express app and adds storefront routes used by local development and the Cloudflare Worker. Existing `.php` URL suffixes are retained for frontend compatibility; they are ordinary Express routes.

## Local setup

1. Use a disposable local MySQL/MariaDB database. Do not use production credentials or data.
2. Review `database/schema.sql` for the current fresh-database structure. Optionally load `database/seed.sql` only into an empty development database; it contains sample catalog rows and zero stock.
3. Copy `.env.example` to an ignored `backend/.env` and configure only local values.
4. Install this package with `npm install --prefix backend`.
5. Start the API with `npm start --prefix backend`; the default local port is 8000.

Do not run migrations as a batch. Existing-database migrations require a verified backup and a schema review; see `database/migrations/README_VYRO_SAFE_MIGRATION_PLAN.md`. The example stock migration is not safe to run without replacing its example updates with verified quantities.

## API conventions and protections

Responses use `{ "success": true, "data": ... }` or `{ "success": false, "error": ... }`. Browser mutations require a CSRF token from `GET /api/auth/csrf.php`, sent as `X-CSRF-Token`, and use credentials. Admin routes additionally load the current user from the database and check `is_admin`. Prices, discounts, and inventory quantities are validated or calculated on the server.

See [../docs/API.md](../docs/API.md) for route groups and [../docs/DATABASE.md](../docs/DATABASE.md) for the data model. Product uploads are validated and stored under `public/uploads/products` in Node mode; try-on photos are private and served only after ownership checks. Worker uploads are stored in `app_uploads`.

## Password and administrator provisioning

`bcryptjs` is used by this standalone backend to verify existing bcrypt-formatted passwords. New passwords use bcrypt when the package is installed and otherwise use Node's scrypt format. Do not pass a password as a shell argument or include one in scripts, logs, or tracked files.

The Worker build imports this backend source from the root package. Confirm that bcrypt verification is included in the Worker bundle before claiming compatibility with legacy bcrypt accounts; the root and backend package manifests are currently separate, and this dependency boundary needs release-build verification.

`scripts/bootstrap-cloud-admin.ps1` prompts for one owner account and performs a database write through its paired script. It requires `TIDB_HOST`, `TIDB_DATABASE`, and `TIDB_USERNAME` to be set explicitly and prompts for passwords without command-line arguments. It is not a routine setup command. Run it only after verifying the intended database and receiving explicit database-owner approval. It does not grant admin rights to all accounts. Never bypass `requireAdmin()`.

## Configuration

See `.env.example` for variable names and placeholders. Keep `.env` private, use a unique local session secret, and keep `VYRO_DEBUG` disabled outside local debugging.

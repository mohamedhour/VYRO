# VYRO Fashion

VYRO is a React storefront and administration dashboard backed by an Express API. The same API is adapted for Cloudflare Workers and uses TiDB Cloud in production.

## Architecture

```text
Browser ── React/Vite assets ───────────────────────────────┐
   │                                                        │
   ├─ /api/chat, /api/auth, /api/orders, /api/promotions ── server.ts
   │                                                        │
   └─ catalog/admin APIs ─────────────────────────────── backend/server.js
                                                            │
Local: MySQL-compatible service       Worker: TiDB Cloud ───┘
```

- `src/` contains the storefront, dashboard, shared UI, locale context, and frontend API clients.
- `server.ts` adds account checkout, promotion validation, AI stylist, and try-on routes. It mounts `backend/server.js` so the same catalog and administration API can run locally or on Workers.
- `backend/server.js` owns catalog, customer session, orders, inventory, categories, promotions management, and admin routes.
- `worker.ts` adapts the Express application to Cloudflare Workers and routes non-API requests to Workers Assets.
- `backend/database/schema.sql` is the fresh-database schema baseline. `seed.sql` loads a sample catalog with zero saleable stock.
- Existing-database migrations are separate from the fresh-install schema; see the migration guidance below before applying any SQL.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/API.md](docs/API.md), [docs/DATABASE.md](docs/DATABASE.md), and [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) for implementation and setup details.

## Requirements

- Node.js 22 or later is recommended for the root project and Cloudflare compatibility.
- A disposable local MySQL/MariaDB database is required to exercise database APIs.
- Do not point local development at production data.

## Local development

Install dependencies in both packages because they have separate lockfiles and serve different runtimes:

```powershell
npm install
npm install --prefix backend
Copy-Item .env.example .env
Copy-Item backend/.env.example backend/.env
```

Set the database values in `backend/.env` to a dedicated local or test database. Set `VITE_API_BASE_URL` and `DATABASE_API_URL` in the root `.env` to `http://localhost:8000`. Set a private, random `VYRO_SESSION_SECRET`. `GEMINI_API_KEY` is optional and only enables Gemini features. Never paste real secret values into tracked files or logs.

For the complete local storefront plus API, open two terminals:

```powershell
# Terminal 1: catalog, account and admin API on port 8000
npm start --prefix backend
```

```powershell
# Terminal 2: Vite on port 5173 and stylist/checkout routes on port 3001
npm run dev
```

The Vite proxy sends selected account, chat, order, promotion, and try-on routes to port 3001. `VITE_API_BASE_URL` sends catalog and admin API calls to port 8000. Check `vite.config.js` and `src/lib/apiBase.js` when changing this split.

### Database setup safety

For a new disposable local database, review `backend/database/schema.sql` first, then optionally load `backend/database/seed.sql`. The seed is sample catalog content and intentionally sets stock to zero; it is not production inventory. Do not apply the seed to an existing store database.

For an existing database, do not import `schema.sql` as a migration and do not run every SQL file in filename order. Migration files may contain data updates or require schema-specific preconditions. In particular, `20261121_stock_by_size.sql` contains example stock updates and must not be run as-is. Take and verify a backup, inspect the live schema, then have the database owner approve each required migration. The backup in this workspace has not been restore-tested. See [the migration review plan](backend/database/migrations/README_VYRO_SAFE_MIGRATION_PLAN.md).

No setup command in this README connects to or modifies production.

## Common commands

```powershell
npm run dev                 # Local Vite + server.ts routes
npm start --prefix backend  # Local catalog/admin API
npm run build               # Production frontend/Worker bundle
npm run lint                # Oxlint
npm test                    # Promo rules and report CSV unit tests
npm run test:promo          # Promo validation unit tests
npm run test:reports        # CSV export unit tests
node --check backend/server.js
```

The tests use fixtures and pure logic; they do not connect to a database. See `docs/DEVELOPMENT.md` for runtime configuration and verification scope.

## Deployment

Production is a Cloudflare Worker configured by `wrangler.jsonc`. The Worker serves built frontend assets and forwards API routes to `server.ts`/`backend/server.js`, using TiDB Cloud bindings. Set `TIDB_USERNAME_SECRET`, `TIDB_PASSWORD`, and `VYRO_SESSION_SECRET` as Cloudflare secrets; do not place credentials in Wrangler `vars`. `TIDB_USERNAME_SECRET` is deliberately distinct from the existing plaintext `TIDB_USERNAME` variable so the two bindings do not conflict during the transition. After deploying the code with the new secret, verify database connectivity before removing the old plaintext variable. Cloudflare deploy credentials are managed outside the repository. Do not deploy from this document or from a local environment configured with production database credentials; follow the project's reviewed release process.

## Security notes

- `.env`, `backend/.env`, `.dev.vars`, secrets, uploads, local databases, and backups are excluded from Git.
- Only the `.example` configuration templates should be committed, and they must contain placeholders only.
- Admin endpoints use server-side authorization; do not create an administrator by setting a client-side flag.
- The Cloud admin bootstrap script targets a specific account and performs database writes. Treat it as a sensitive, explicitly approved operation; it is not part of routine setup.
- Never put passwords in command-line arguments. Use the reviewed interactive/admin provisioning process for the target environment.

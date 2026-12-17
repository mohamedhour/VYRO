# Development and verification

## Configuration

Root `.env.example` documents frontend and `server.ts` settings. Backend `.env.example` documents the standalone Node API and local database settings. `.dev.vars.example` lists Worker local binding names; it is a template only. Copy examples to ignored local files and replace placeholders with dedicated development values. Never point the local Worker at production unless a separate approved procedure specifically requires it.

| Variable | Runtime | Purpose |
| --- | --- | --- |
| `VITE_API_BASE_URL` | Vite/browser | Base URL for catalog and admin APIs |
| `DATABASE_API_URL` | `server.ts` | API origin used by checkout/catalog helpers |
| `CHAT_PORT` / `PORT` | `server.ts` | Local extension API port (default 3001) |
| `PORT` | `backend/server.js` | Standalone Node API port (default 8000) |
| `VYRO_DB_HOST`, `VYRO_DB_PORT`, `VYRO_DB_NAME`, `VYRO_DB_USER`, `VYRO_DB_PASS`, `VYRO_DB_SSL` | Node backend | Local MySQL/MariaDB connection options |
| `VYRO_ALLOWED_ORIGINS` | Node backend | Allowed browser origins |
| `VYRO_SESSION_SECRET` | API runtimes | Session signing secret; keep private and unique per environment |
| `TIDB_HOST`, `TIDB_DATABASE` | Worker | TiDB connection location and database name |
| `TIDB_USERNAME_SECRET`, `TIDB_PASSWORD` | Worker secret bindings | Database credentials; configure both as Cloudflare secrets for the target environment. The username binding name is distinct from the legacy plaintext variable name. |
| `GEMINI_API_KEY` | `server.ts` | Optional AI stylist/try-on provider key |
| `NODE_ENV`, `CLOUDFLARE_WORKER`, `VYRO_IS_HTTPS`, `VYRO_DEBUG` | Server/runtime | Runtime mode, cookie transport, and debug behavior |

Variable values are intentionally not included here. Do not commit `.env`, `backend/.env`, or `.dev.vars`.

## Checks

```powershell
npm run build
npm run lint
npm test
node --check backend/server.js
```

`npm test` runs database-independent unit checks for promo rules, report CSV generation, order identifiers, bcrypt compatibility, and checkout idempotency. These checks do not verify database transactions against a live database, auth against a live database, Cloudflare bindings, network access, or production behavior. Runtime integration checks require an explicitly isolated local test database and synthetic data.

The `backend/` package has a separate lockfile. Validate or install it separately with `npm install --prefix backend`; do not remove its manifest or lockfile as duplicates.

## Release boundaries

`npm run build` validates the frontend/Worker bundle but does not publish. `npm run cloudflare:deploy` publishes production resources and must be run only as part of an approved release. Database migrations are separate operations and must never be inferred from a successful build.

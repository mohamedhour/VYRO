# Architecture overview

## Runtime boundaries

VYRO has two Express entry layers and two deployment modes:

1. `worker.ts` is the Cloudflare entry point. It supplies TiDB configuration to the shared database adapter, forwards `/health`, `/api/*`, and `/uploads/*` to the `server.ts` Express application, and serves other requests through the `ASSETS` binding.
2. `server.ts` adds customer account checkout, promo validation, AI stylist, and virtual try-on routes. It mounts `backend/server.js` for catalog, login/session, orders, admin, inventory, category, and promotion management routes.
3. `backend/server.js` can also run directly as a Node API on port 8000. Local Vite proxies selected storefront routes to `server.ts` on port 3001 and uses `VITE_API_BASE_URL` for the catalog/admin API.
4. `src/App.tsx` composes the storefront and lazily loads larger flows and the admin dashboard. Reusable storefront UI is in `src/components`; admin views are implemented as dashboard sections and focused management components.

```text
Cloudflare: Worker (worker.ts) -> Express (server.ts) -> legacy API (backend/server.js) -> TiDB Cloud
Local:     Vite (5173) -> server.ts (3001) for selected routes
           Vite (5173) -> backend/server.js (8000) for catalog/admin API
```

The `backend/` package has its own manifest and lockfile for running the Node API independently. The root package is the Vite/Worker application and includes the dependencies used while bundling the integrated Worker. Keep those install contexts distinct when modifying dependencies.

## Source layout

| Path | Responsibility |
| --- | --- |
| `src/components/` | Storefront and admin UI components |
| `src/components/tryon/`, `src/components/outfit/`, `src/components/ui/` | Focused virtual try-on, outfit builder, and shared primitives |
| `src/context/` | Cross-page locale state and translations |
| `src/data/` | Catalog types and development fallback catalog |
| `src/lib/` | API clients and focused frontend domain helpers |
| `backend/server.js` | Catalog, account, admin, order, inventory, promotion, and upload APIs |
| `backend/promoRules.cjs` | Pure promo normalization and discount rules shared with tests |
| `backend/database/` | Fresh schema, optional seed, and existing-database migrations |
| `server.ts` | Checkout, customer, AI, promo validation, and try-on endpoints |
| `worker.ts` / `wrangler.jsonc` | Worker runtime and Cloudflare asset/binding configuration |
| `scripts/` | Small database-independent automated checks |
| `docs/` | Architecture, API, data model, and development guidance |

## Change guidelines

- Keep data access in API/backend modules; do not calculate trusted prices, discounts, permissions, or stock in browser code.
- Keep UI state and presentation in components; extract a helper only when it has a stable domain purpose or is shared.
- Preserve the established API path names while clients depend on them.
- Keep Worker-incompatible filesystem behavior behind the existing runtime checks.
- Changes to database shape belong in a new, reviewed migration and in the fresh-install schema where appropriate. Never run migrations from development setup automatically.
- Avoid moving files without updating dynamic imports, Vite proxies, Wrangler entry configuration, and upload paths.

## Operational boundaries

Local MariaDB/XAMPP and production TiDB Cloud are separate systems. The Worker cannot reach a developer's loopback database. `.dev.vars` and Cloudflare secrets must not be copied into source or printed in logs. The Worker deployment and database migration processes are independent; a code deployment does not apply SQL migrations.

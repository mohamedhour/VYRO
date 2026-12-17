<div align="center">

<img src="public/assets/aistudio/VYRO_FASHION_campaign.png" alt="VYRO Fashion — Dress the Future" width="100%" />

# VYRO Fashion

### A futuristic fashion storefront and commerce management platform

[Visit the Store](https://vyro-fashion.hoursimo69.workers.dev/) · [GitHub Repository](https://github.com/mohamedhour/VYRO)

![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-UI%20and%20API-3178c6?logo=typescript&logoColor=white)
![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-f38020?logo=cloudflare&logoColor=white)
![TiDB Cloud](https://img.shields.io/badge/Database-TiDB%20Cloud-00a6a6)

</div>

VYRO is a full-stack fashion commerce platform that pairs a customer-facing storefront with an administration workspace. The project brings product discovery, customer accounts, checkout, order operations, promotions, and inventory management into one application, styled around the VYRO futuristic fashion identity.

> The banner above is an existing VYRO campaign asset. A screenshot gallery is not included yet; see [Visual showcase](#visual-showcase) for the screenshots needed to complete it.

## Table of contents

- [Highlights](#highlights)
- [Technology](#technology)
- [Architecture](#architecture)
- [Project structure](#project-structure)
- [Local development](#local-development)
- [Database setup and safety](#database-setup-and-safety)
- [Checks](#checks)
- [Visual showcase](#visual-showcase)
- [Documentation](#documentation)
- [Security](#security)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [License](#license)
- [Author and acknowledgements](#author-and-acknowledgements)

## Highlights

- **Storefront:** product catalog, search, product details, cart, customer accounts, and wishlist.
- **Checkout:** server-side order confirmation, stock validation, promotion validation, and checkout idempotency support.
- **Admin workspace:** dashboard analytics, product and category management, order operations, promotion management, and inventory tools.
- **Inventory:** aggregate and size-level stock support, adjustments, and movement history.
- **Customer experiences:** VYRO FIT virtual try-on and an AI stylist integration, subject to provider configuration.
- **Responsive VYRO design:** dark surfaces, neon accents, campaign artwork, and layouts for smaller screens.

These are application capabilities reflected in the source code. External provider configuration, database availability, and production credentials are required for corresponding runtime features.

## Technology

| Layer | Technologies |
| --- | --- |
| Frontend | React, TypeScript, Vite, Tailwind CSS |
| API and application services | Express, Node.js, TypeScript route layer |
| Local database | MySQL-compatible database through `mysql2` |
| Production database | TiDB Cloud through `@tidbcloud/serverless` |
| Production runtime | Cloudflare Workers and Workers Assets |
| Quality checks | Oxlint, Node.js tests, Vite production build |

## Architecture

```mermaid
flowchart TB
  Browser[Customer or admin browser]
  UI[React and Vite application]
  Worker[Cloudflare Worker<br/>worker.ts]
  Express[Express application<br/>server.ts]
  API[Catalog and admin API<br/>backend/server.js]
  Assets[Workers Assets<br/>built static files]
  TiDB[(TiDB Cloud<br/>production)]
  MySQL[(MySQL or MariaDB<br/>local development)]

  Browser --> UI
  UI -->|/api requests| Worker
  Worker --> Express
  Express --> API
  Worker -->|non-API requests| Assets
  API --> TiDB
  API --> MySQL
  Assets --> Browser
```

In production, `worker.ts` adapts the Express application for Cloudflare Workers and serves the built frontend assets. `server.ts` handles checkout and related storefront services, and mounts `backend/server.js` for catalog and administration APIs. The local Node backend uses a MySQL-compatible service; production uses TiDB Cloud. These environments must use separate configuration and credentials.

## Project structure

```text
.
├── .github/workflows/       # CI verification and Cloudflare deployment workflow
├── backend/
│   ├── database/            # Fresh schema, seed, and reviewed migrations
│   ├── scripts/             # Controlled administrative utilities
│   ├── server.js            # Catalog, account, admin, order, and inventory API
│   └── *.test.*             # Database-independent backend tests
├── docs/                    # Architecture, API, database, development, security
├── public/assets/           # VYRO campaign and product assets
├── scripts/                 # Focused application test scripts
├── src/
│   ├── components/          # Storefront and admin UI
│   ├── context/             # Shared application and locale state
│   ├── data/                # Catalog types and development data
│   └── lib/                 # API clients and domain helpers
├── server.ts                # Checkout and storefront service routes
├── worker.ts                # Cloudflare Worker entry point
├── wrangler.jsonc           # Worker and asset configuration
└── vite.config.js           # Vite and local API proxy configuration
```

See the [architecture guide](docs/ARCHITECTURE.md) for runtime responsibilities and the [API reference](docs/API.md) for the current route inventory.

## Local development

### Prerequisites

- Node.js 22 or later.
- npm.
- A dedicated local MySQL/MariaDB database for database-backed API development.

Do not use production credentials or data for local development.

### 1. Clone and install

```powershell
git clone https://github.com/mohamedhour/VYRO.git
cd VYRO
npm ci
npm ci --prefix backend
```

The root application and `backend/` use separate package manifests and lockfiles.

### 2. Prepare local environment files

Copy the templates only when the target files do not already exist:

```powershell
if (!(Test-Path .env)) { Copy-Item .env.example .env }
if (!(Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
```

Set `VITE_API_BASE_URL` and `DATABASE_API_URL` in the root `.env` to `http://localhost:8000`. Configure `backend/.env` to point to your dedicated local database, and set a private local `VYRO_SESSION_SECRET`. `GEMINI_API_KEY` is optional and is used by Gemini-backed functionality when configured.

Environment files are ignored by Git. Never paste real credentials into tracked files, logs, or screenshots.

### 3. Create a disposable database

Create a new, empty local database for development. Review `backend/database/schema.sql`, then apply it to that empty database using your local database client. Optionally load `backend/database/seed.sql` for sample catalog content; the seed initializes product stock to zero.

Do not import the fresh-install schema or sample seed into an existing store database.

### 4. Run the application

Start the backend and frontend in separate terminals from the project root:

```powershell
# Terminal 1: catalog and admin API (default port 8000)
npm start --prefix backend
```

```powershell
# Terminal 2: Vite and server.ts routes (Vite default port 5173)
npm run dev
```

Open `http://localhost:5173`. Vite proxies selected account, checkout, promotion, chat, and try-on routes to `server.ts` on port 3001. Catalog and admin API requests use the configured `VITE_API_BASE_URL`.

## Database setup and safety

- `backend/database/schema.sql` describes a fresh database; it is not an upgrade script.
- Migration files have individual preconditions. Do not run them all by filename order.
- **Do not run `20261121_stock_by_size.sql` as-is:** it contains example stock updates.
- Before changing an existing database, inspect its live schema, take a backup, verify restoration, and obtain database-owner approval for each required migration.
- The backup described in the migration review documentation passed structural checks, but restoration has not been tested.

Read the [database guide](docs/DATABASE.md) and [safe migration plan](backend/database/migrations/README_VYRO_SAFE_MIGRATION_PLAN.md) before any database changes. No README setup command targets production.

## Checks

Run from the repository root:

```powershell
npm run lint
npm test
node --check backend/server.js
npm run build
```

The test suite covers promo rules, CSV generation, order identifiers, bcrypt compatibility, and checkout idempotency using local fixtures. It does not connect to a database, verify production bindings, or prove live transaction behavior. Database integration tests require an explicitly isolated local test database and synthetic data.

## Visual showcase

The repository currently includes the campaign artwork used at the top of this README, but it does not include verified application screenshots. To complete the gallery, provide fresh, non-sensitive screenshots from the running application for these views:

| Suggested filename | View to capture |
| --- | --- |
| `docs/screenshots/homepage.png` | Storefront homepage |
| `docs/screenshots/product-catalog.png` | Product catalog and filters |
| `docs/screenshots/product-details.png` | Product detail view |
| `docs/screenshots/cart-checkout.png` | Cart and checkout, using synthetic details |
| `docs/screenshots/admin-dashboard.png` | Admin dashboard with non-sensitive data |
| `docs/screenshots/inventory-management.png` | Inventory management |
| `docs/screenshots/orders-management.png` | Orders management with synthetic or sanitized records |
| `docs/screenshots/promo-codes-management.png` | Promo code management |

Do not include customer names, email addresses, phone numbers, addresses, session data, tokens, or production order details in screenshots. These are requested filenames only; the image files are not present or linked yet.

## Documentation

| Document | Purpose |
| --- | --- |
| [Architecture](docs/ARCHITECTURE.md) | Runtime boundaries and code organization |
| [API reference](docs/API.md) | Storefront, account, and admin API routes |
| [Database guide](docs/DATABASE.md) | Data model and safe schema workflow |
| [Development guide](docs/DEVELOPMENT.md) | Local configuration and verification scope |
| [Deployment guide](docs/DEPLOYMENT.md) | Worker bindings and release checks |
| [Security guide](docs/SECURITY.md) | Secret handling and repository safety |

## Security

Keep `.env`, `backend/.env`, `.dev.vars`, database backups, local database files, private uploads, and credentials out of Git. Commit only example configuration files containing placeholders. Production secrets belong in the appropriate Cloudflare secret bindings.

Review [docs/SECURITY.md](docs/SECURITY.md) before contributing. Do not post secrets, customer information, database exports, or sensitive production logs in public issues or pull requests.

## Roadmap

There is no formal public roadmap in the repository yet. Future priorities should be documented through reviewed GitHub issues or project updates rather than inferred from this README.

## Contributing

Contributions and focused bug reports are welcome. Before proposing a change:

1. Open an issue for substantial changes so scope and behavior can be discussed.
2. Keep changes focused and preserve the existing VYRO experience and security boundaries.
3. Run lint, tests, backend syntax checks, and the production build.
4. Inspect the full diff and ensure it contains no secrets, private uploads, customer data, or database backups.
5. Document database changes separately; never run a production migration as part of a code contribution.

## License

No `LICENSE` file is currently included in this repository. The project’s license has not been specified; do not assume that the code is available for reuse under an open-source license.

## Author and acknowledgements

**Author:** [@mohamedhour](https://github.com/mohamedhour)

VYRO is built with the React, TypeScript, Vite, Express, Node.js, Cloudflare Workers, and TiDB ecosystems. See `package.json` and `backend/package.json` for the project’s direct dependencies.

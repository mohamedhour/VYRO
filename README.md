 <div align="center">

<p align="center">
  <img
    src="https://raw.githubusercontent.com/mohamedhour/VYRO/main/public/assets/aistudio/vryopage.png"
    alt="VYRO Fashion — Wear the Future"
    width="100%"
  />
</p>

  <h1>VYRO FASHION</h1>

  <h3>WEAR THE FUTURE. DEFINE YOUR STYLE.</h3>

  <p>
    A next-generation fashion commerce experience.
    <br />
    Designed for the future of streetwear.
  </p>

  <br />

  <a href="https://vyro-fashion.hoursimo69.workers.dev/">
    <img src="https://img.shields.io/badge/EXPLORE%20VYRO-LIVE%20STORE-e9003f?style=for-the-badge" alt="Explore VYRO" />
  </a>

  <a href="https://github.com/mohamedhour/VYRO">
    <img src="https://img.shields.io/badge/SOURCE-GITHUB-181717?style=for-the-badge&logo=github" alt="GitHub Repository" />
  </a>

  <br /><br />

  ![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)
  ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
  ![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat-square&logo=vite&logoColor=white)
  ![Node.js](https://img.shields.io/badge/Node.js-339933?style=flat-square&logo=nodedotjs&logoColor=white)
  ![Cloudflare](https://img.shields.io/badge/Cloudflare-Workers-F38020?style=flat-square&logo=cloudflare&logoColor=white)
  ![TiDB](https://img.shields.io/badge/Database-TiDB-00A6A6?style=flat-square)

</div>

---

## THE BRAND

**Fashion beyond limits.**

VYRO is a full-stack fashion commerce platform built around a futuristic streetwear identity.

The platform combines a customer-facing shopping experience with an integrated administration workspace, bringing products, customers, orders, promotions, and inventory operations into one digital ecosystem.

Our focus is simple: combine modern technology, premium visual design, and practical e-commerce functionality.

---

## PLATFORM EXPERIENCE

<table>
<tr>
<td width="50%" valign="top">

### 01 — THE STOREFRONT

A modern shopping environment designed around the VYRO identity.

- Responsive shopping experience
- Product discovery and search
- Product details and collections
- Shopping cart and wishlist
- Customer accounts
- Multi-language interface
- Order tracking

</td>
<td width="50%" valign="top">

### 02 — THE ADMIN WORKSPACE

A centralized environment for store operations.

- Dashboard analytics
- Product and category management
- Order management
- Inventory monitoring
- Stock adjustments
- Promo code management
- Business reporting

</td>
</tr>
<tr>
<td width="50%" valign="top">

### 03 — VYRO FIT

An interactive outfit-building experience.

- Photo-based outfit preview
- Product selection
- Outfit summaries
- Size and color selection
- AI stylist integration

</td>
<td width="50%" valign="top">

### 04 — COMMERCE ENGINE

Backend functionality supporting store operations.

- Server-side checkout
- Stock validation
- Promotion validation
- Order processing
- Checkout idempotency
- Database-backed operations

</td>
</tr>
</table>

---

## VISUAL IDENTITY

VYRO follows a distinctive visual direction:

| Element | Direction |
|---|---|
| Primary palette | Black / Charcoal |
| Typography | Modern and bold |
| Accent | Neon Red |
| Interface | Premium and minimal |
| Design language | Futuristic streetwear |
| Experience | Responsive and interactive |

---

## TECHNOLOGY

The platform uses a modern full-stack architecture.

| Technology | Responsibility |
|---|---|
| React | User interface |
| TypeScript | Typed application layer |
| Vite | Development and production builds |
| Tailwind CSS | Interface styling |
| Node.js | Server runtime |
| Express | Backend services |
| MySQL / MariaDB | Local database |
| TiDB Cloud | Production database |
| Cloudflare Workers | Production runtime |

---

## SYSTEM ARCHITECTURE

```mermaid
flowchart TB
    U[Customer / Administrator]
    F[React + TypeScript Frontend]
    W[Cloudflare Worker]
    E[Express Application]
    A[Backend API]
    S[Workers Assets]
    D[(TiDB Cloud)]
    L[(Local MySQL / MariaDB)]

    U --> F
    F --> W
    W --> E
    W --> S
    E --> A
    A --> D
    A --> L
```

**Production:** Cloudflare Workers handles application requests and serves frontend assets. The backend provides commerce and administration services, using TiDB Cloud for production data.

**Development:** A local MySQL-compatible database supports isolated development and testing.

---

## PROJECT STRUCTURE

```text
VYRO/
│
├── .github/
│   └── workflows/
│
├── backend/
│   ├── database/
│   │   ├── schema.sql
│   │   ├── seed.sql
│   │   └── migrations/
│   ├── scripts/
│   └── server.js
│
├── docs/
│   ├── ARCHITECTURE.md
│   ├── API.md
│   ├── DATABASE.md
│   ├── DEVELOPMENT.md
│   ├── DEPLOYMENT.md
│   └── SECURITY.md
│
├── public/
│   └── assets/
│
├── scripts/
│
├── src/
│   ├── components/
│   ├── context/
│   ├── data/
│   └── lib/
│
├── server.ts
├── worker.ts
├── wrangler.jsonc
├── vite.config.js
└── README.md
```

---

## GETTING STARTED

### Prerequisites

- Node.js 22+
- npm
- MySQL or MariaDB for local database development

### Installation

**1. Clone the repository**

```bash
git clone https://github.com/mohamedhour/VYRO.git
cd VYRO
```

**2. Install dependencies**

```bash
npm ci
npm ci --prefix backend
```

**3. Configure environment variables**

```powershell
if (!(Test-Path .env)) {
    Copy-Item .env.example .env
}

if (!(Test-Path backend/.env)) {
    Copy-Item backend/.env.example backend/.env
}
```

Configure the local API URLs, database connection, and private session secret according to the environment templates.

**4. Prepare the development database**

Create a new empty local database and review:

- `backend/database/schema.sql`
- `backend/database/seed.sql`

Do not apply fresh-install schemas or development seeds to an existing production database.

**5. Start the backend**

```bash
npm start --prefix backend
```

**6. Start the frontend**

In a separate terminal:

```bash
npm run dev
```

Open:

`http://localhost:5173`

---

## QUALITY & VERIFICATION

Run the available project checks:

```bash
npm run lint
npm test
node --check backend/server.js
npm run build
```

Database-backed integration tests require an explicitly isolated local test database.

Passing these checks does not independently verify production database connectivity or live deployment behavior.

---

## SECURITY FIRST

Security is part of the platform's development approach.

- Server-side validation for sensitive operations.
- Private environment configuration.
- Protected administrator functionality.
- Database migration review.
- Protection of customer information.
- No production credentials in source control.
- No private customer information in public screenshots.

For further details, see [SECURITY.md](docs/SECURITY.md).

---

## DOCUMENTATION

| Resource | Description |
|---|---|
| [Architecture](docs/ARCHITECTURE.md) | System architecture |
| [API Reference](docs/API.md) | Application API |
| [Database](docs/DATABASE.md) | Database structure |
| [Development](docs/DEVELOPMENT.md) | Local setup |
| [Deployment](docs/DEPLOYMENT.md) | Production deployment |
| [Security](docs/SECURITY.md) | Security practices |

---

## PROJECT STATUS

VYRO is an actively developed project.

Future development directions include further improvements to the storefront, analytics, product discovery, administration experience, and VYRO FIT capabilities.

---

## CONTRIBUTING

Contributions and focused bug reports are welcome.

1. Fork the repository.
2. Create a feature branch.
3. Implement your changes.
4. Run the available quality checks.
5. Review the changes for security and privacy.
6. Submit a pull request.

---

## LICENSE

Distributed under the MIT License.

See [LICENSE](LICENSE) for details.

---

<div align="center">

  <br />

  <h1>VYRO.</h1>

  **FASHION BEYOND LIMITS.**

  <br />

  Built with vision. Designed for the future.

  <br /><br />

  **Created by [Mohamed Hour](https://github.com/mohamedhour)**

  [VISIT VYRO](https://vyro-fashion.hoursimo69.workers.dev/) · [EXPLORE SOURCE](https://github.com/mohamedhour/VYRO)

</div>

# VYRO Fashion

<p align="center">
  <img
    src="public/assets/aistudio/vyropage.png"
    alt="VYRO Fashion — Wear the Future"
    width="100%"
  />
</p>

<p align="center">
  <strong>Wear the Future.</strong>
  <br />
  A modern fashion e-commerce platform built to deliver a premium shopping experience.
</p>

<p align="center">
  <a href="https://vyro-fashion.hoursimo69.workers.dev/">Live Website</a>
  ·
  <a href="https://github.com/mohamedhour/VYRO">GitHub Repository</a>
</p>

---

## Overview

**VYRO Fashion** is a modern e-commerce platform designed for a premium online fashion shopping experience.

The platform combines a responsive storefront with an administration workspace, allowing customers to explore products and manage their shopping experience while administrators manage products, orders, promotions, and inventory from one place.

The project focuses on clean UI design, reliable commerce workflows, inventory accuracy, and secure server-side operations.

## Main Features

### Storefront

- Modern and responsive fashion storefront.
- Product catalog and product details.
- Product search and browsing.
- Shopping cart and checkout experience.
- Customer account functionality.
- Wishlist functionality.
- Promotional codes during checkout.
- Responsive experience across desktop and mobile devices.

### Admin Dashboard

- Centralized administration workspace.
- Dashboard overview and sales analytics.
- Product management.
- Category management.
- Order management and status updates.
- Inventory monitoring and stock adjustments.
- Promotion and discount code management.
- CSV data export tools.

### Inventory Management

- Track product stock.
- Manage stock by product size.
- Record inventory movements.
- Monitor stock availability.
- Update quantities through the administration workspace.
- Restore stock when eligible orders are cancelled.

### Orders & Checkout

- Server-side checkout validation.
- Stock availability verification.
- Promotion code validation.
- Order processing and status management.
- Checkout idempotency support to help prevent duplicate order processing.

### Promotions

- Create and manage promotional codes.
- Configure discount rules.
- Manage promotion availability and usage limits.
- Validate promotional codes during checkout.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, TypeScript, Vite |
| Styling | Tailwind CSS |
| Backend | Node.js, Express |
| Database | MySQL-compatible database |
| Production Database | TiDB Cloud |
| Deployment | Cloudflare Workers |
| Static Assets | Cloudflare Workers Assets |
| Testing | Node.js tests |
| Code Quality | Oxlint |

## Architecture

VYRO uses a frontend and backend architecture:

- **Frontend:** React application built with Vite.
- **Backend:** Express-based API services for commerce and administration.
- **Database:** MySQL-compatible database for application data.
- **Production Runtime:** Cloudflare Workers.
- **Production Database:** TiDB Cloud.

The Cloudflare Worker handles application requests, routes API requests to backend services, and serves the built frontend assets.

## Project Structure

```text
VYRO/
├── backend/
│   ├── server.js
│   └── ...
├── docs/
│   ├── ARCHITECTURE.md
│   ├── API.md
│   ├── DATABASE.md
│   ├── DEVELOPMENT.md
│   ├── DEPLOYMENT.md
│   └── SECURITY.md
├── public/
│   └── assets/
│       └── aistudio/
│           └── vyropage.png
├── src/
│   ├── assets/
│   ├── components/
│   ├── pages/
│   └── ...
├── worker.ts
├── server.ts
├── package.json
├── schema.sql
└── README.md
```

## Getting Started

### Requirements

Before running the project locally, make sure you have:

- Node.js
- npm
- MySQL or MariaDB
- Git

### 1. Clone the repository

```bash
git clone https://github.com/mohamedhour/VYRO.git
cd VYRO
```

### 2. Install dependencies

```bash
npm ci
npm ci --prefix backend
```

### 3. Configure environment variables

Create the required environment files using the available examples:

```bash
.env.example
backend/.env.example
```

Configure the local API and database connection according to your environment.

For local development, the frontend API base URL should point to:

```env
VITE_API_BASE_URL=http://localhost:8000
DATABASE_API_URL=http://localhost:8000
```

Configure the backend database connection and session secret in `backend/.env`.

**Important:** Never commit real passwords, API keys, session secrets, or production credentials.

### 4. Start the backend

```bash
npm start --prefix backend
```

### 5. Start the frontend

In a separate terminal:

```bash
npm run dev
```

Open the local development URL displayed by Vite, usually:

```text
http://localhost:5173
```

## Database & Migrations

VYRO uses a MySQL-compatible database.

The repository contains database schema and migration files for application setup and database changes.

**Database safety guidelines:**

- Back up the database before applying migrations.
- Review migration requirements before execution.
- Do not run fresh-install schema scripts against an existing production database without reviewing their effects.
- Never use production credentials in local development.
- Verify database changes in a separate environment before production deployment.

## Quality Checks

Run the following commands before submitting changes:

```bash
npm run lint
npm test
node --check backend/server.js
npm run build
```

These checks help validate code quality, application behavior, backend syntax, and frontend production builds.

Passing automated checks does not automatically guarantee that production database operations or live integrations have been verified.

## Documentation

Additional technical documentation is available in the `docs/` directory:

- [Architecture](docs/ARCHITECTURE.md)
- [API Documentation](docs/API.md)
- [Database Documentation](docs/DATABASE.md)
- [Development Guide](docs/DEVELOPMENT.md)
- [Deployment Guide](docs/DEPLOYMENT.md)
- [Security Documentation](docs/SECURITY.md)

## Deployment

The production application is deployed using Cloudflare Workers.

**Live website:**

https://vyro-fashion.hoursimo69.workers.dev/

Deployment configuration and environment-specific settings should be reviewed before publishing changes.

## Security

Security is an important part of VYRO's development.

The project follows these principles:

- Keep sensitive credentials on the server.
- Validate important operations on the backend.
- Protect administrative functionality.
- Use secure session configuration.
- Validate stock and promotion rules during checkout.
- Avoid exposing customer information in logs and exports.
- Review database migrations before deployment.

For more information, see [SECURITY.md](docs/SECURITY.md).

## License

This project is licensed under the MIT License.

## Author

**Mohamed Hour**

GitHub: [@mohamedhour](https://github.com/mohamedhour)

---

<p align="center">
  <strong>VYRO Fashion</strong>
  <br />
  Wear the Future.
</p>

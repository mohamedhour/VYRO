# Deployment guide

## Runtime and bindings

The production application is a Cloudflare Worker defined by `worker.ts` and configured in `wrangler.jsonc`. It serves the Vite build from the configured assets directory and routes API requests through the Express application. The Worker database adapter uses TiDB Cloud.

The non-secret Worker variables in `wrangler.jsonc` describe runtime behavior and database location. Configure the following sensitive values as Cloudflare secrets in the correct Worker environment:

- `TIDB_USERNAME_SECRET`
- `TIDB_PASSWORD`
- `VYRO_SESSION_SECRET`
- `GEMINI_API_KEY` only when the optional AI features are enabled

Never copy secret values into tracked files, shell history, screenshots, or logs. Local development should use separate credentials and an isolated database; do not reuse production credentials in `.dev.vars`.

## Pre-release checks

Run these checks from the repository root:

```powershell
npm ci
npm ci --prefix backend
npm run lint
npm test
node --check backend/server.js
npm run build
npx wrangler@4 deploy --dry-run
```

A dry run builds and inspects the Worker bundle; it does not prove database connectivity or publish the Worker. Confirm the target account, Worker name, and bindings without printing secret values. Verify production read-only health and public storefront paths after a separately approved deployment.

## Deployment boundary

The repository's Cloudflare workflow is deliberately separate from CI checks and is gated by `CLOUDFLARE_DEPLOY_ENABLED`. Deployment and database migration are separate operations. Never infer that a successful Worker deployment applied a database migration. Review migration preconditions, backup/restore readiness, and obtain database-owner approval before any schema change.

Do not deploy from a local shell that may have production database credentials unless the release has been explicitly approved.

# Security and public repository checklist

## Secrets and private data

- Keep `.env`, `backend/.env`, `.dev.vars`, private keys, database backups, local database files, uploaded customer content, and credentials out of Git.
- Commit only `.example` configuration templates with placeholders, never real values.
- Configure production credentials as Cloudflare secrets. Do not include values in Wrangler variables, frontend code, screenshots, issue reports, or logs.
- Treat admin bootstrap operations as privileged database writes. Never pass passwords as command-line arguments or use production data for local tests.
- Do not publish customer exports, database dumps, uploaded files, or account data in issues or pull requests.

## Before opening a pull request

1. Check `git status` and inspect the exact diff.
2. Run `npm run lint`, `npm test`, `npm run build`, and backend syntax checks.
3. Verify no environment files, credentials, backup dumps, or private uploads are included.
4. Never attach production logs or exports without removing personal and secret information.

The repository's automated checks do not replace a security review or live database authorization test.

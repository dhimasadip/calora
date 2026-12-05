# Calora

Self-hosted, AI-powered calorie and wellness tracker. Calora combines reviewed AI estimates, manual logging, weight trends, local reminders, and an offline-capable daily dashboard.

See [calora-web-prd.md](calora-web-prd.md) for the product requirements.

## Stack
- **Web**: React 18 + Vite 5 + Tailwind v4 + shadcn/ui + Recharts
- **API**: Fastify v5 + Drizzle ORM + PostgreSQL 16
- **AI**: OpenAI GPT-6 Luna via the official `openai` SDK, with editable food and workout estimates and a read-only streaming coach
- **Monorepo**: pnpm Workspaces

## Quick start (dev)

Start a PostgreSQL instance reachable from your development shell and create a database and login for Calora. Set `DATABASE_URL` to that database in `apps/api/.env`, set `APP_URL=http://localhost:5173` and `NODE_ENV=development`, and fill in the AI and JWT credentials.

```bash
test -f apps/api/.env || cp .env.example apps/api/.env
# Edit apps/api/.env before running the commands below.
pnpm install
pnpm db:push
pnpm dev
# web → http://localhost:5173
# api → http://localhost:3001
```

## Production (Docker on a Linux VPS)

In the repository root, create `.env` from `.env.example` if needed. Fill in the JWT secrets and `OPENAI_API_KEY`, and set `APP_URL` to your public HTTPS origin, such as `https://calora.example.com`. Set `SMTP_USER` and `SMTP_PASS` to enable account registration and email verification.

This setup requires Docker Engine running on the Linux VPS. All services share the VPS network namespace, so an existing `DATABASE_URL=postgresql://calora_user:password@localhost:5432/calora` works for PostgreSQL running on the VPS. Docker Desktop and WSL can use a different network namespace from the machine running PostgreSQL. In that case, use a database address reachable from the Docker host.

The migration and API services both use `DOCKER_DATABASE_URL` when set, then `DATABASE_URL`. If both are unset, they use `POSTGRES_USER`, `POSTGRES_PASSWORD`, and `POSTGRES_DB` to connect to `127.0.0.1:5432`. Remove any old `DOCKER_DATABASE_URL` value if you want Compose to use your existing `DATABASE_URL`. A database on another machine needs a private address reachable from the VPS.

Startup runs `drizzle-kit push` against the selected database before starting the API. Back up an existing database before upgrading.

```bash
test -f .env || cp .env.example .env
# Edit .env before running the commands below.
docker compose config --quiet
docker compose up -d --build --wait
curl -fsS http://127.0.0.1:3001/health
curl -fsS http://127.0.0.1:4001/healthz
```

The web and API listen directly on the VPS at `127.0.0.1:4001` and `127.0.0.1:3001`. Keep both ports free before starting Calora. Set `APP_URL` to the public HTTPS origin used for Calora.

For Caddy on the VPS, add a site block to the existing Caddyfile and replace `calora.example.com` with the domain you pointed at the VPS:

```caddyfile
calora.example.com {
	reverse_proxy 127.0.0.1:4001 {
		flush_interval -1
	}
}
```

`flush_interval -1` lets the coach's streaming replies reach the browser as they arrive. Caddy obtains and renews HTTPS certificates automatically when the domain resolves to the VPS and ports 80 and 443 are reachable. Validate and reload Caddy using the configuration path and service commands for your VPS. Once active, set `APP_URL=https://calora.example.com` in Calora's `.env`, then redeploy so secure login cookies and the API CORS origin use the public URL.

## GitHub Actions deployment

Pull requests targeting `main` run type checking and linting when opened, updated, or reopened. Merging a pull request runs those checks on the exact commit written to `main` and deploys that commit after the checks pass. This merge event is the only deployment trigger.

Configure the repository secrets `VPS_HOST`, `VPS_PORT`, `VPS_USER`, and `VPS_SSH_KEY`. If the SSH key is encrypted, also set `VPS_SSH_PASSPHRASE` to its passphrase. The SSH user needs Docker access and a Calora checkout at `opt/apps/calora` relative to its home directory, with the production `.env` already configured.

Each deployment builds the images, runs `drizzle-kit push` against the configured database, then starts the API and web and waits for their health checks. The deployment stops if the schema update cannot confirm success. Calora currently has no checked-in SQL migration history, so the deployment applies the Drizzle schema directly to preserve compatibility with existing databases. Deployments run serially, and an older queued revision is skipped if a newer revision is already checked out.

To switch an existing DeepSeek deployment, set `OPENAI_API_KEY` to an [OpenAI API key](https://platform.openai.com/api-keys) in the environment used by the API. Remove the old `OPENAI_BASE_URL`, `OPENAI_MODEL`, and `AI_PRICE_*` overrides to use OpenAI GPT-6 Luna and its standard rates. Rerun the Docker Compose command above or restart the local dev server to apply the configuration.

## Project layout

```
apps/
  web/   React + Vite frontend
  api/   Fastify backend
packages/
  shared/ Types, Zod schemas, BMR/TDEE math (imported by web and api)
```

## Key commands

| Command | Purpose |
|---|---|
| `pnpm dev` | Run web + api in parallel |
| `pnpm db:push` | Push Drizzle schema to DB (dev) |
| `pnpm db:generate` | Generate SQL migration from schema |
| `pnpm db:migrate` | Apply migrations |
| `pnpm db:studio` | Open Drizzle Studio |
| `pnpm build` | Build all workspaces |
| `pnpm typecheck` | Typecheck all workspaces |

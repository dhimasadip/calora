# AGENTS.md

This file provides guidance to Codex (Codex.ai/code) when working with code in this repository.

## Codex Model Delegation

The primary agent owns requirements, architecture, implementation strategy, task ordering, complex debugging, and final verification. The project defaults and named roles live in `.codex/config.toml` and `.codex/agents/`.

Use the named roles for creative design and for nontrivial development tasks.

| Role | Model | Reasoning | Responsibility |
|---|---|---|---|
| Primary | `gpt-6.2-sol` | High | Plan, coordinate, resolve design decisions, and verify the integrated result |
| `explorer` | `gpt-6-luna` | High | Trace affected code paths, dependencies, and existing conventions |
| `designer` | `gpt-6.2-astra` | High | Design visual concepts, layouts, user flows, and interactions |
| `worker` | `gpt-6.2-sol` | Medium | Implement scoped changes in the web, API, shared, or database code |
| `tester` | `gpt-6.1-terra` | Medium | Verify acceptance criteria and run relevant regression checks |
| `reviewer` | `gpt-6.2-sol` | High | Independently review the diff for correctness, security, performance, and maintainability |

1. Use `explorer` when discovery is needed. Resolve architecture and requirements before handing implementation to `worker`.
2. Delegate creative UI and UX work, including design-only requests, to `designer`. When the task includes implementation, give `worker` the agreed design handoff. UI fixes that follow established patterns can go directly to `worker`.
3. Give each agent the relevant context, acceptance criteria, and file ownership. Run independent tasks in parallel within the four-subagent limit. Sequence changes that touch the same files and preserve existing work.
4. Once the implementation is ready, delegate testing to `tester` and independent review to `reviewer`. Have `worker` address confirmed issues, then rerun the affected checks.
5. Check the model and reasoning effort reported for each delegated run when available. Report any unavailable model, model substitution, or setting that could not be verified.
6. Inspect the final diff and verification results against the acceptance criteria. Resolve critical findings and report any checks that failed or could not run.

Handle trivial tasks directly and reuse prior findings. Subagents carry out their assigned scope and return results or blockers to the primary agent.

## Project Overview

**Calora** is a self-hosted, AI-powered calorie and nutrition tracking web app. Users log food and workouts via a conversational AI agent (left panel); a visualization dashboard (right panel) updates in real-time. Calorie targets are personalized using Mifflin-St Jeor / TDEE formulas collected during a mandatory onboarding questionnaire.

## Monorepo Structure

pnpm Workspaces monorepo:

```
calora/
├── apps/
│   ├── web/          # React 18 + Vite 5 + Tailwind CSS v4 + shadcn/ui + Recharts
│   └── api/          # Fastify v5 + Drizzle ORM + PostgreSQL 18
├── packages/
│   └── shared/       # Shared TypeScript types, Zod schemas, TDEE/BMR calculation logic
├── docker-compose.yml
└── pnpm-workspace.yaml
```

## Commands

### Root (monorepo)
```bash
pnpm install              # install all workspace dependencies
pnpm dev                  # start web + api in parallel (dev mode)
pnpm build                # build all workspaces
pnpm lint                 # lint all workspaces
pnpm typecheck            # tsc --noEmit across all workspaces
pnpm test                 # run all tests
```

### Web (`apps/web`)
```bash
pnpm --filter web dev          # Vite dev server
pnpm --filter web build        # production build
pnpm --filter web typecheck
pnpm --filter web test         # Vitest
```

### API (`apps/api`)
```bash
pnpm --filter api dev          # tsx watch / ts-node dev server
pnpm --filter api build
pnpm --filter api typecheck
pnpm --filter api test
pnpm --filter api db:migrate   # run Drizzle migrations
pnpm --filter api db:push      # push schema to DB (dev only)
pnpm --filter api db:studio    # open Drizzle Studio
```

### Docker (self-hosted)
```bash
docker compose up -d           # start all services (web, api, db, adminer)
docker compose down
```

## Tech Stack Decisions

| Concern | Choice | Notes |
|---|---|---|
| Styling | Tailwind CSS v4 | CSS-first config via `@import "tailwindcss"` — **no `tailwind.config.js`**; uses Lightning CSS |
| Components | shadcn/ui | Copy-owned Radix UI + Tailwind primitives in `apps/web/src/components/ui/` |
| Charts | Recharts | Composable React chart components |
| ORM | Drizzle ORM | Schema-as-code in `apps/api/src/db/schema.ts`; migrations in `apps/api/src/db/migrations/` |
| Auth | `@fastify/jwt` + `@fastify/cookie` | JWT access token (15 min) + refresh token (30 days) in HttpOnly, SameSite=Strict cookies |
| AI | OpenAI SDK (`openai`) → GPT-6 Luna | OpenAI API with SSE streaming and access to the user profile and today's logs |

## Architecture Patterns

### API Route Layout (Fastify)
- Plugin-per-feature pattern using `fastify-plugin`
- Routes registered under `/api/v1/`
- Auth middleware applied globally; public routes: `/api/v1/auth/login`, `/api/v1/auth/register`
- Rate limiting on `/api/v1/auth/login`: 10 attempts / 15 min / IP

### Frontend Layout
- Dual-panel dashboard: left 40% = AI chat, right 60% = visualization tabs (Today | This Week | Macros | Full Log)
- Mobile: panels stack vertically; right panel becomes a bottom sheet/tab
- Onboarding wizard (4-step) blocks dashboard access until `onboarding_complete = true`

### Shared Package
- `packages/shared` contains: TypeScript interfaces for API request/response, Zod validation schemas, BMR/TDEE calculation functions
- Both `apps/web` and `apps/api` import from `@calora/shared`

### TDEE / BMR Calculation
Implemented in `packages/shared/src/calculations.ts`. Use Mifflin-St Jeor:
- Male: `10w + 6.25h − 5a + 5`; Female: `10w + 6.25h − 5a − 161`
- TDEE = BMR × activity multiplier (1.2 / 1.375 / 1.55 / 1.725 / 1.9)
- Calorie target = TDEE ± goal adjustment (±275 / ±550 / ±1100 kcal for mild/moderate/aggressive bulk or cut)

### Workout Calorie Estimation
MET-based: `Calories = MET × weight_kg × duration_hours`. MET values live in `packages/shared/src/constants.ts`.

### AI Agent Integration
- Frontend streams SSE from `POST /api/v1/ai/coach`
- Agent context injected server-side: user profile, today's log
- Agent must not give medical advice; caveat approximations for homemade food; ask one clarifying question when ambiguous

## Database Schema (Core Tables)

- **users**: `id, email, password_hash, display_name, onboarding_complete, created_at`
- **user_profiles**: `user_id, date_of_birth, sex, height_cm, weight_kg, activity_level, goal, goal_intensity, target_weight_kg, daily_calorie_target, updated_at`
- **food_logs**: `id, user_id, logged_at, description, calories, protein_g, carbs_g, fat_g, meal_type, source, raw_input`
- **workout_logs**: `id, user_id, logged_at, description, workout_type, duration_minutes, calories_burned, source, raw_input`
- **agent_messages**: `id, user_id, session_id, role, content, created_at`
- **ai_usage_logs**: `id, user_id, kind, model, prompt_tokens, completion_tokens, total_tokens, prompt_cache_hit_tokens, prompt_cache_miss_tokens, cost_usd, created_at`

## Environment Variables

```
DATABASE_URL          # PostgreSQL connection string
JWT_SECRET            # access token secret
JWT_REFRESH_SECRET    # refresh token secret
OPENAI_API_KEY        # OpenAI API key (platform.openai.com), server-side only
OPENAI_BASE_URL       # optional; defaults to https://api.openai.com/v1
OPENAI_MODEL          # optional; defaults to gpt-6-luna
AI_DAILY_LIMIT        # optional; daily AI invocations per user
AI_CACHE_TTL_HOURS    # optional; estimate cache TTL
AI_PRICE_INPUT_PER_M  # optional; USD per 1M input tokens (default 0.10)
AI_PRICE_INPUT_CACHE_HIT_PER_M  # optional; USD per 1M cache-hit input tokens (default 0.01)
AI_PRICE_OUTPUT_PER_M # optional; USD per 1M output tokens (default 0.50)
ADMIN_EMAIL           # optional; admin console login (AI cost dashboard at /admin)
ADMIN_PASSWORD        # optional; admin console password (plaintext, timing-safe compare)
SMTP_HOST             # optional SMTP relay host (defaults to Gmail smtp.gmail.com:587)
SMTP_PORT             # optional relay port (default 587; 465 implies implicit TLS)
SMTP_USER             # Gmail address used to send verification emails (service: gmail)
SMTP_PASS             # Gmail App Password (requires 2FA); never sent to browsers
SMTP_FROM             # optional sender address for emails (defaults to SMTP_USER)
APP_URL               # public URL of the app
NODE_ENV              # development | production
```

## Security Requirements

- Passwords: bcrypt (cost ≥ 12) or Argon2; minimum 8 chars, must include letter + number
- All API routes require auth except login/register
- No public data endpoints; no external telemetry
- WCAG 2.1 AA compliance target for all UI

# Architecture

## Tech stack

| Layer | Choice |
|---|---|
| Repo | pnpm monorepo, all TypeScript |
| Frontend | React + Vite (SPA) + shadcn/ui; chat via SSE streaming |
| Backend | Hono on **plain Node** (`@hono/node-server`), self-hosted on a VPS |
| DB | **PostgreSQL** — behind a swappable repository port |
| ORM | Drizzle (`drizzle-orm/node-postgres`) |
| Auth | Better Auth (Drizzle/Postgres adapter; Redis for session secondary storage, later) |
| LLM | official `openai` SDK against a configurable OpenAI-compatible endpoint |
| Quality | Biome, Vitest, dependency-cruiser, knip, jscpd, husky, GitHub Actions |

**Deployment**: self-hosted on a mainland-China VPS (Cloudflare's edge is unreliable in China and any China-serving domain needs ICP 备案). Provider-agnostic via ports & adapters, so individual concerns (DB, cache, email) can later move to Aliyun managed services (RDS PostgreSQL, Redis/Tair, DirectMail) by swapping one adapter each.

Deferred: payments, vector DB (memory is a small per-target profile, not RAG-scale), provider-management UI.

## Monorepo layout

```
packages/
  api/      Hono API on Workers — ALL business logic + shared schemas
  web/      React + Vite SPA — a thin skin over the client
  client/   typed SDK over the API (hc<AppType>) — used by tests AND web
```

Dependency direction: `web → client → api`. Nothing depends on `web`.

Shared types and Zod schemas live in `packages/api/src/shared/` and are exported via the `@mbti/api/shared` subpath — consumed by `client` and (when needed) by `web` directly.

## Core principle: Ports & Adapters

External concerns (DB, LLM, auth) are never called directly by business logic. Each sits behind an **interface (port)**; concrete **adapters** implement it; the composition root wires them in. Swapping any provider = rewrite one adapter. This is the same philosophy as the provider-agnostic LLM layer.

### Backend layers (`packages/api`)

```
routes/      Thin HTTP handlers (Hono). Read services from context.
services/    Business logic. Depend on ports (domain), never on adapters.
adapters/    Concrete port impls — db (Postgres/Drizzle), llm (OpenAI-compatible), auth.
domain/      Entities + port interfaces. Pure, no outward dependencies.
app.ts       createApp(deps) — the DI seam (see below).
index.ts     Node entry — builds the Pg pool from env, wires REAL adapters, serves over HTTP.
```

Rules (enforced by `.dependency-cruiser.cjs`, CI-blocking; test files are excluded):
- `domain/` must not import `services/`, `adapters/`, or `routes/`
- `services/` must not import `adapters/` or `routes/`
- `adapters/` must not import `services/` or `routes/`
- `routes/` must not import `adapters/` (services arrive via context)

### Frontend layers (`packages/web`)

```
L0  components/ui/   shadcn/ui primitives
L1  foundation/      Shared infra not owned by any feature
L2  domains/<name>/  Feature-specific logic, one dir per feature
L3  pages/<name>/    Route-level views
```

Higher imports lower, never the reverse; no cross-domain / cross-page imports. Enforced by `apps/web/.dependency-cruiser.cjs`.

## The DI seam

`createApp(deps)` builds the Hono app from injected adapters instead of hardcoding them:

```ts
// production (Node entry) — real adapters wired from env (DATABASE_URL → Pg pool)
createApp({ targetRepo: new PgTargetRepository(db) });
// tests — in-memory adapters, no database needed
createApp({ targetRepo: new InMemoryTargetRepository() });
```

`AppType = ReturnType<typeof createApp>` stays free of runtime/infra types, so `@mbti/client` imports it cleanly.

## The typed client SDK

`packages/client` wraps Hono's `hc<AppType>` — types flow from the server's routes with **no codegen**. It exposes semantic methods (`client.targets.create()`), throws `ApiError` on non-2xx, and is the single entry used by **both** integration tests and the web frontend. The chat endpoint will get a dedicated streaming method (async iterator), not plain request/response.

## Quality-gate Harness

Every package ships with its Harness from day one (modeled on `/Users/hh/Desktop/77home/ui`):

| Gate | Tool | Scope |
|---|---|---|
| Types | TypeScript strict | per package (`tsconfig.base.json`) |
| Lint/format/imports | Biome | root config |
| Unit/integration tests | Vitest | per package |
| Architecture boundaries | dependency-cruiser | per package rules |
| Dead code / unused deps | knip | root |
| Duplication (≤5%) | jscpd | root |
| Pre-commit gate | husky + lint-staged | root |
| CI | GitHub Actions | re-runs all gates |

Run `pnpm typecheck / test / dep-check / knip / cpd / check` (see [testing.md](testing.md) for the runner notes).

## Conventions

- **No barrel re-exports** inside a package (`noReExportAll` is a Biome error); a package's own `src/index.ts` public entry is the exception.
- Cross-layer / cross-dir imports use the `@/` alias (web); same-dir imports are relative.
- The contract lives in `packages/api/src/shared/` — schemas are exported via `@mbti/api/shared` and consumed by `client`; no separate shared package.
- Domain stays infra-agnostic; infra types (the Pg `Pool`/Drizzle db, `process.env`) appear only in `index.ts` and the relevant adapter.

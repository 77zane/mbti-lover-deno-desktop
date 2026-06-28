# Testing

## Philosophy

Test **logic, not wiring**. Assert **correct behavior, not current behavior** — if the implementation has a bug, fix the implementation, not the test.

> If a test only proves "the code does what the code does", it has no value.

Difficulty rises pure functions < services/hooks < components. When something is hard to test, extract the logic into a pure function (or a service behind a port) first.

## The pyramid

| Level | Where | Runs on |
|---|---|---|
| **Unit** | per package, co-located `*.test.ts` | node (or jsdom for web) |
| **Integration** | `packages/client` — DI + the typed client | node, in-memory adapters |
| **Infra integration** | server, real adapters | node + a real Postgres (local Docker / CI) |
| **E2E** | Playwright over the real UI | later, after the web app exists |

## Unit tests

**Test:** pure functions with branching/validation (zod schemas, stage transitions); services (fake the port and assert the logic).
**Skip:** type defs, constants, re-exports, thin library wrappers, adapters that only translate to an external API (cover those in integration).

Co-locate: `target-service.ts` ↔ `target-service.test.ts`. Inject a fake/in-memory port — no DB, no Worker:

```ts
const service = new TargetService(new InMemoryTargetRepository());
```

See `apps/server/src/services/target-service.test.ts` and `packages/shared/src/schemas/target.test.ts`.

## Integration tests (default — DI + client, node, no workerd)

Inject an **in-memory adapter** into the real app via the `createApp(deps)` seam, then point the **client's `fetch` at the in-memory app**. The same typed client the frontend uses drives `HTTP → validation → routes → service → repo`, in plain node:

```ts
import { createApp } from "@mbti/server/app";
import { InMemoryTargetRepository } from "@mbti/server/testing";
import { createClient } from "@mbti/client";

const app = createApp({ targetRepo: new InMemoryTargetRepository() });
const client = createClient({
  baseUrl: "http://test.local",
  fetch: async (input, init) => app.request(input, init), // in-memory app, not the network
});

const created = await client.targets.create({ nickname: "小红", mbti: "ENFP" });
expect(await client.targets.list()).toContainEqual(created);
```

These live in `packages/client` (the client is the driver). Type safety comes from `hc<AppType>` — a server contract change makes the tests fail to **compile**. See `packages/client/src/integration.test.ts`.

## Infra integration tests (real Postgres)

To exercise the real adapters (Postgres via Drizzle, Better Auth), point them at a throwaway Postgres and drive the real app. Unlike the old Workers/workerd setup, this runs on plain Node — **so it works on the macOS 12 dev box too**. Email is still faked here (`FakeEmail` captures the verification link in memory — never send real mail from a test).

`packages/api/src/auth.infra.test.ts` is the reference: it applies migrations, wires real Better Auth + `PgTargetRepository` + `FakeEmail`, and runs register → verify (via the captured link) → login → per-user scoped targets. It's gated on `TEST_DATABASE_URL` (skipped when unset, so the default `pnpm test` stays green with no DB) and removes the user it creates. Run it with:

```bash
TEST_DATABASE_URL=postgresql://postgres@localhost:5432/mbti_test \
  pnpm --filter @mbti/api exec vitest run src/auth.infra.test.ts
```

Seed/clean with unique names (`` `t-${Date.now()}` ``) or a per-run schema/transaction.

## E2E (later)

Playwright drives the real UI once the web app exists. Prefer semantic locators (`getByRole`), then `data-testid` for structural wrappers; avoid positional/CSS selectors.

## Running

```bash
# node lives in nvm on the dev box — put it on PATH first:
export PATH="/Users/hh/.nvm/versions/node/v24.17.0/bin:$PATH"

corepack pnpm test                       # all packages
corepack pnpm --filter @mbti/client test # one package
corepack pnpm typecheck / dep-check / knip / cpd / check   # the rest of the gates
```

Empty packages use `vitest run --passWithNoTests`. Architecture rules (dependency-cruiser) exclude `*.test.ts` — tests may legitimately cross layers to wire doubles.

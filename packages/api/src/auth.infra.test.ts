import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { BetterAuthAuth, createBetterAuth } from "./adapters/auth/better-auth";
import { InMemoryAppConfigRepository } from "./adapters/db/in-memory-app-config-repository";
import { PgMessageRepository } from "./adapters/db/pg-message-repository";
import { PgTargetMemoryRepository } from "./adapters/db/pg-target-memory-repository";
import { PgTargetReportRepository } from "./adapters/db/pg-target-report-repository";
import { PgTargetRepository } from "./adapters/db/pg-target-repository";
import { PgUserProfileRepository } from "./adapters/db/pg-user-profile-repository";
import { FakeEmail } from "./adapters/email/fake-email";
import { ConfigurableLLM } from "./adapters/llm/configurable-llm";
import { FakeLlmProbe } from "./adapters/llm/fake-llm-probe";
import { createApp } from "./app";

/**
 * Infra-integration test: the REAL Better Auth + Postgres adapters, with only email
 * faked (FakeEmail captures the verification link in memory — NO real mail is sent).
 * Exercises the full journey register → verify → login → per-user scoped targets →
 * forgot/reset password.
 *
 * Needs a reachable Postgres: set TEST_DATABASE_URL (point it at a throwaway DB).
 * Without it the suite is skipped, so the default `pnpm test` stays green with no DB.
 * Migrations are applied automatically; the one user it creates is removed afterwards.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

describe.skipIf(!TEST_DATABASE_URL)("auth flow — real Postgres + FakeEmail", () => {
  let pool: Pool;
  let app: ReturnType<typeof createApp>;
  let fakeEmail: FakeEmail;
  const email = `t-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.com`;
  const password = "secret12345";

  beforeAll(async () => {
    pool = new Pool({ connectionString: TEST_DATABASE_URL });
    const db: NodePgDatabase = drizzle(pool);
    await migrate(db, { migrationsFolder: "drizzle" });

    fakeEmail = new FakeEmail();
    const auth = new BetterAuthAuth(
      createBetterAuth(db, {
        secret: "test-secret-test-secret-test-secret-1234",
        baseURL: "http://localhost",
        email: fakeEmail,
        requireEmailVerification: true,
      }),
    );
    const appConfigRepo = new InMemoryAppConfigRepository();
    app = createApp({
      targetRepo: new PgTargetRepository(db),
      userProfileRepo: new PgUserProfileRepository(db),
      messageRepo: new PgMessageRepository(db),
      targetMemoryRepo: new PgTargetMemoryRepository(db),
      targetReportRepo: new PgTargetReportRepository(db),
      appConfigRepo,
      auth,
      llm: new ConfigurableLLM(appConfigRepo),
      llmProbe: new FakeLlmProbe(),
    });
  });

  afterAll(async () => {
    // Cascade removes this user's account/session/targets too.
    await pool.query('DELETE FROM "user" WHERE email = $1', [email]);
    await pool.end();
  });

  const json = (body: unknown, cookie?: string) => ({
    method: "POST",
    headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}) },
    body: JSON.stringify(body),
  });

  it("register → verify → login → scoped targets; anonymous 401; forgot→reset password", async () => {
    // Register: verification required, so no session yet and a mail is "sent".
    const signUp = await app.request(
      "/api/auth/sign-up/email",
      json({ name: "测试", email, password }),
    );
    expect(signUp.status).toBe(200);
    const signUpBody = (await signUp.json()) as {
      token: string | null;
      user: { emailVerified: boolean };
    };
    expect(signUpBody.user.emailVerified).toBe(false);
    expect(signUpBody.token).toBeNull();

    // The verification mail was captured, not sent — pull the link out of it.
    expect(fakeEmail.sent).toHaveLength(1);
    expect(fakeEmail.sent[0]?.to).toBe(email);
    const url = fakeEmail.sent[0]?.body.match(/https?:\/\/\S+/)?.[0];
    expect(url, "verification URL present in email body").toBeDefined();

    // Visiting the link marks the email verified (server-side; it then redirects).
    const verify = await app.request(url as string);
    expect([200, 302]).toContain(verify.status);

    // Login now succeeds and sets a session cookie.
    const signIn = await app.request("/api/auth/sign-in/email", json({ email, password }));
    expect(signIn.status).toBe(200);
    const setCookies = signIn.headers.getSetCookie?.() ?? [signIn.headers.get("set-cookie") ?? ""];
    const cookie = setCookies
      .map((c) => c.split(";")[0])
      .filter(Boolean)
      .join("; ");
    expect(cookie).toBeTruthy();

    // Authenticated: create + list, scoped to this user.
    const create = await app.request(
      "/api/targets",
      json({ nickname: "小红", mbti: "ENFP" }, cookie),
    );
    expect(create.status).toBe(201);
    const { id: targetId } = (await create.json()) as { id: string };

    const list = await app.request("/api/targets", { headers: { cookie } });
    expect(list.status).toBe(200);
    expect((await list.json()) as unknown[]).toHaveLength(1);

    // Report (persisted in Postgres): set own MBTI, none yet, generate, read it back.
    await app.request("/api/profile", {
      method: "PUT",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ mbti: "INTJ" }),
    });
    const noReport = await app.request(`/api/targets/${targetId}/report`, { headers: { cookie } });
    expect(((await noReport.json()) as { report: string | null }).report).toBeNull();

    const gen = await app.request(`/api/targets/${targetId}/report`, json({}, cookie));
    expect(gen.status).toBe(200);

    const stored = await app.request(`/api/targets/${targetId}/report`, { headers: { cookie } });
    expect(((await stored.json()) as { report: string | null }).report).toBeTruthy();

    // Anonymous request is rejected.
    const anon = await app.request("/api/targets");
    expect(anon.status).toBe(401);

    // Forgot password: request a reset; the link is captured by FakeEmail, not sent.
    const forget = await app.request(
      "/api/auth/request-password-reset",
      json({ email, redirectTo: "http://localhost/reset" }),
    );
    expect(forget.status).toBe(200);
    const resetMail = fakeEmail.sent.at(-1);
    expect(resetMail?.to).toBe(email);
    const token = resetMail?.body.match(/reset-password\/([^?\s]+)/)?.[1];
    expect(token, "reset token present in email").toBeTruthy();

    // Use the token to set a new password.
    const newPassword = "newsecret45678";
    const reset = await app.request("/api/auth/reset-password", json({ newPassword, token }));
    expect(reset.status).toBe(200);

    // The old password no longer works; the new one does.
    const oldLogin = await app.request("/api/auth/sign-in/email", json({ email, password }));
    expect(oldLogin.status).not.toBe(200);
    const newLogin = await app.request(
      "/api/auth/sign-in/email",
      json({ email, password: newPassword }),
    );
    expect(newLogin.status).toBe(200);
  });
});

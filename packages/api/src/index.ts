import "dotenv/config";
import { serve } from "@hono/node-server";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { BetterAuthAuth, createBetterAuth } from "./adapters/auth/better-auth";
import { FakeAuth } from "./adapters/auth/fake-auth";
import { InMemoryAppConfigRepository } from "./adapters/db/in-memory-app-config-repository";
import { InMemoryMessageRepository } from "./adapters/db/in-memory-message-repository";
import { InMemoryTargetMemoryRepository } from "./adapters/db/in-memory-target-memory-repository";
import { InMemoryTargetReportRepository } from "./adapters/db/in-memory-target-report-repository";
import { InMemoryTargetRepository } from "./adapters/db/in-memory-target-repository";
import { InMemoryUserProfileRepository } from "./adapters/db/in-memory-user-profile-repository";
import { PgMessageRepository } from "./adapters/db/pg-message-repository";
import { PgTargetMemoryRepository } from "./adapters/db/pg-target-memory-repository";
import { PgTargetReportRepository } from "./adapters/db/pg-target-report-repository";
import { PgTargetRepository } from "./adapters/db/pg-target-repository";
import { PgUserProfileRepository } from "./adapters/db/pg-user-profile-repository";
import { ConsoleEmail } from "./adapters/email/console-email";
import { SmtpEmail } from "./adapters/email/smtp-email";
import { ConfigurableLLM } from "./adapters/llm/configurable-llm";
import { OpenAiLlmProbe } from "./adapters/llm/openai-llm-probe";
import { type AppDeps, createApp } from "./app";
import type { AppConfigRepository } from "./domain/app-config";
import type { EmailPort } from "./domain/email";

export type { AppType } from "./app";

const port = Number(process.env.PORT ?? 8787);

/** SMTP transport when configured (e.g. Aliyun DirectMail), else console (dev). */
function buildEmail(): EmailPort {
  const { MAIL_SMTP_HOST, MAIL_SMTP_USER, MAIL_SMTP_PASS, MAIL_FROM } = process.env;
  if (MAIL_SMTP_HOST && MAIL_SMTP_USER && MAIL_SMTP_PASS && MAIL_FROM) {
    return new SmtpEmail({
      host: MAIL_SMTP_HOST,
      port: Number(process.env.MAIL_SMTP_PORT ?? 465),
      user: MAIL_SMTP_USER,
      pass: MAIL_SMTP_PASS,
      from: MAIL_FROM,
    });
  }
  console.warn("SMTP not configured — using ConsoleEmail (dev, emails are logged not sent)");
  return new ConsoleEmail();
}

/**
 * Build the production dependency set from the environment.
 * With DATABASE_URL set we wire the real Postgres + Better Auth adapters; without it
 * we fall back to an in-memory store and a fixed dev user so local dev runs with no
 * database (no real sign-up/in in that mode).
 */
async function buildDeps(): Promise<AppDeps> {
  const appConfigRepo: AppConfigRepository = new InMemoryAppConfigRepository();
  const { LLM_BASE_URL, LLM_API_KEY, LLM_MODEL } = process.env;
  if (LLM_BASE_URL && LLM_API_KEY && LLM_MODEL) {
    await appConfigRepo.saveLlm({ baseURL: LLM_BASE_URL, apiKey: LLM_API_KEY, model: LLM_MODEL });
  }
  const llm = new ConfigurableLLM(appConfigRepo);
  const llmProbe = new OpenAiLlmProbe();

  const databaseUrl = process.env.DATABASE_URL;
  if (databaseUrl) {
    const db = drizzle(new Pool({ connectionString: databaseUrl }));
    const auth = new BetterAuthAuth(
      createBetterAuth(db, {
        secret: process.env.BETTER_AUTH_SECRET ?? "",
        baseURL: process.env.BETTER_AUTH_URL ?? `http://localhost:${port}`,
        email: buildEmail(),
        requireEmailVerification: process.env.REQUIRE_EMAIL_VERIFICATION === "true",
        trustedOrigins: process.env.TRUSTED_ORIGINS?.split(",")
          .map((o) => o.trim())
          .filter(Boolean),
      }),
    );
    return {
      targetRepo: new PgTargetRepository(db),
      userProfileRepo: new PgUserProfileRepository(db),
      messageRepo: new PgMessageRepository(db),
      targetMemoryRepo: new PgTargetMemoryRepository(db),
      targetReportRepo: new PgTargetReportRepository(db),
      appConfigRepo,
      auth,
      llm,
      llmProbe,
    };
  }
  console.warn("DATABASE_URL not set — using in-memory store + dev user (not persisted)");
  return {
    targetRepo: new InMemoryTargetRepository(),
    userProfileRepo: new InMemoryUserProfileRepository(),
    messageRepo: new InMemoryMessageRepository(),
    targetMemoryRepo: new InMemoryTargetMemoryRepository(),
    targetReportRepo: new InMemoryTargetReportRepository(),
    appConfigRepo,
    auth: new FakeAuth({ userId: "dev" }),
    llm,
    llmProbe,
  };
}

const app = createApp(await buildDeps());

serve({ fetch: app.fetch, port }, ({ port }) => {
  console.log(`API listening on http://localhost:${port}`);
});

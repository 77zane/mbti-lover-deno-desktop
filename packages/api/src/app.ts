import { Hono } from "hono";
import type { AppConfigRepository } from "./domain/app-config";
import type { AuthPort } from "./domain/auth";
import type { LLMPort, LlmProbe } from "./domain/llm";
import type { MessageRepository } from "./domain/message";
import type { TargetRepository } from "./domain/target";
import type { TargetMemoryRepository } from "./domain/target-memory";
import type { TargetReportRepository } from "./domain/target-report";
import type { UserProfileRepository } from "./domain/user-profile";
import type { AppEnv } from "./routes/env";
import { profileRoutes } from "./routes/profile";
import { settingsRoutes } from "./routes/settings";
import { targetRoutes } from "./routes/targets";
import { AppConfigService } from "./services/app-config-service";
import { ChatService } from "./services/chat-service";
import { ReportService } from "./services/report-service";
import { TargetService } from "./services/target-service";
import { UserProfileService } from "./services/user-profile-service";

/**
 * The set of adapters the app needs — injected, never hardcoded.
 * Production wires real adapters (Postgres, Better Auth, …); tests wire fakes.
 */
export interface AppDeps {
  targetRepo: TargetRepository;
  userProfileRepo: UserProfileRepository;
  messageRepo: MessageRepository;
  targetMemoryRepo: TargetMemoryRepository;
  targetReportRepo: TargetReportRepository;
  appConfigRepo: AppConfigRepository;
  auth: AuthPort;
  llm: LLMPort;
  llmProbe: LlmProbe;
}

/**
 * Build the Hono app from injected dependencies (DI seam).
 * AppType is derived from this and consumed by @mbti/client's `hc<AppType>`,
 * so the same typed client drives integration tests AND the frontend.
 */
export function createApp(deps: AppDeps) {
  const app = new Hono<AppEnv>();

  app.use("*", async (c, next) => {
    c.set("targetService", new TargetService(deps.targetRepo));
    c.set("userProfileService", new UserProfileService(deps.userProfileRepo));
    c.set("reportService", new ReportService(deps.llm, deps.targetReportRepo));
    c.set("chatService", new ChatService(deps.messageRepo, deps.targetMemoryRepo, deps.llm));
    c.set("appConfigService", new AppConfigService(deps.appConfigRepo, deps.llmProbe));
    c.set("user", await deps.auth.getSession(c.req.raw));
    await next();
  });

  // The auth provider serves its own sign-up/in/out routes under /api/auth/*.
  app.on(["GET", "POST"], "/api/auth/*", (c) => deps.auth.handler(c.req.raw));

  return app
    .route("/api/targets", targetRoutes)
    .route("/api/profile", profileRoutes)
    .route("/api/settings", settingsRoutes);
}

export type AppType = ReturnType<typeof createApp>;

import type { Session } from "../domain/auth";
import type { ChatService } from "../services/chat-service";
import type { ReportService } from "../services/report-service";
import type { TargetService } from "../services/target-service";
import type { UserProfileService } from "../services/user-profile-service";
import type { AppConfigService } from "../services/app-config-service";

/**
 * The Hono context every route shares. Services arrive via context (never imported
 * as adapters); `user` is the resolved session (null when anonymous), set by the
 * root middleware in app.ts.
 */
export type AppEnv = {
  Variables: {
    targetService: TargetService;
    userProfileService: UserProfileService;
    reportService: ReportService;
    chatService: ChatService;
    appConfigService: AppConfigService;
    user: Session | null;
  };
};

import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type { AuthPort, Session } from "../../domain/auth";
import type { EmailPort } from "../../domain/email";
import { account, session, user, verification } from "../db/schema";

interface BetterAuthOpts {
  /** Secret for signing sessions/tokens (BETTER_AUTH_SECRET). */
  secret: string;
  /** Public base URL the auth routes are served from (BETTER_AUTH_URL). */
  baseURL: string;
  /** Transport for verification email. */
  email: EmailPort;
  /** When true, users must verify their email before they can sign in. */
  requireEmailVerification: boolean;
  /** Extra origins allowed for callbackURL / redirectTo (the SPA origin in dev, where
   * the frontend is served from a different port than the API). */
  trustedOrigins?: string[];
}

/** Build the Better Auth instance over our Drizzle/Postgres schema. */
export function createBetterAuth(db: NodePgDatabase, opts: BetterAuthOpts) {
  return betterAuth({
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: { user, session, account, verification },
    }),
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: opts.requireEmailVerification,
      // Forgot-password: email a link to the reset page. `url` already carries the
      // one-time token (and the frontend redirect); clicking it lets the user set a
      // new password. Always available, independent of email verification.
      sendResetPassword: async ({ user, url }) => {
        await opts.email.send({
          to: user.email,
          subject: "重置你的密码 · MBTI 恋爱大师",
          body: `你好,我们收到了重置密码的请求。请点击以下链接设置新密码(链接一段时间后失效):\n\n${url}\n\n如果这不是你本人的操作,请忽略此邮件,你的密码不会改变。`,
        });
      },
    },
    emailVerification: {
      // Only push verification mail when we actually gate sign-in on it.
      sendOnSignUp: opts.requireEmailVerification,
      sendVerificationEmail: async ({ user, url }) => {
        await opts.email.send({
          to: user.email,
          subject: "验证你的邮箱 · MBTI 恋爱大师",
          body: `你好,请点击以下链接完成邮箱验证(链接一段时间后失效):\n\n${url}\n\n如果这不是你本人的操作,请忽略此邮件。`,
        });
      },
    },
    secret: opts.secret,
    baseURL: opts.baseURL,
    ...(opts.trustedOrigins ? { trustedOrigins: opts.trustedOrigins } : {}),
  });
}

type BetterAuthInstance = ReturnType<typeof createBetterAuth>;

/**
 * AuthPort backed by Better Auth: resolves sessions via its server API and serves
 * its own routes under /api/auth/*. The rest of the app only sees the port.
 */
export class BetterAuthAuth implements AuthPort {
  constructor(private readonly auth: BetterAuthInstance) {}

  async getSession(req: Request): Promise<Session | null> {
    const result = await this.auth.api.getSession({ headers: req.headers });
    return result ? { userId: result.user.id } : null;
  }

  handler(req: Request): Promise<Response> {
    return this.auth.handler(req);
  }
}

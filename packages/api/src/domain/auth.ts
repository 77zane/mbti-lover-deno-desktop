/** A resolved session — who is making the current request. Minimal & infra-agnostic. */
export interface Session {
  userId: string;
}

/**
 * Port: the auth provider. Resolves the current session, and serves the provider's
 * own HTTP routes (sign-up/in/out, …) mounted under /api/auth/*. Business/HTTP code
 * depends on this, never on Better Auth (or any provider) directly. The production
 * adapter wraps Better Auth; tests inject a fake.
 */
export interface AuthPort {
  getSession(req: Request): Promise<Session | null>;
  handler(req: Request): Promise<Response>;
}

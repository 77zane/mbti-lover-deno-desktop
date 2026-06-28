import type { AuthPort, Session } from "../../domain/auth";

interface FakeAuthOptions {
  enableAuthRoutes?: boolean;
}

/**
 * In-memory auth for tests and local desktop MVPs. It returns a preconfigured
 * session for app requests and implements the tiny Better Auth route subset that
 * the frontend login/register/session client calls.
 */
export class FakeAuth implements AuthPort {
  constructor(
    private readonly session: Session | null = { userId: "u1" },
    private readonly defaultUser = {
      id: session?.userId ?? "u1",
      email: "demo@mbti.local",
      name: "Desktop Demo",
      emailVerified: true,
    },
    private readonly options: FakeAuthOptions = {},
  ) {}

  getSession(_req: Request): Promise<Session | null> {
    return Promise.resolve(this.session);
  }

  async handler(req: Request): Promise<Response> {
    if (!this.options.enableAuthRoutes) {
      return new Response("auth not available in fake", { status: 501 });
    }

    const url = new URL(req.url);
    const json = (body: unknown, init?: ResponseInit) =>
      Response.json(body, {
        ...init,
        headers: {
          "set-cookie": `mbti_fake_session=${this.session?.userId ?? ""}; Path=/; SameSite=Lax`,
          ...init?.headers,
        },
      });

    if (url.pathname.endsWith("/get-session")) {
      return this.session
        ? json({
            session: {
              id: "desktop-demo-session",
              userId: this.session.userId,
              expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30).toISOString(),
            },
            user: this.defaultUser,
          })
        : json(null);
    }

    if (url.pathname.endsWith("/sign-in/email") || url.pathname.endsWith("/sign-up/email")) {
      const user = { ...this.defaultUser };
      try {
        const body = (await req.json()) as { email?: string; name?: string };
        user.email = body.email || user.email;
        user.name = body.name || user.name;
      } catch {
        // The desktop fake accepts any credentials.
      }
      return json({ token: "desktop-demo-token", user });
    }

    if (url.pathname.endsWith("/sign-out")) {
      return json({ success: true });
    }

    if (
      url.pathname.endsWith("/send-verification-email") ||
      url.pathname.endsWith("/request-password-reset") ||
      url.pathname.endsWith("/reset-password")
    ) {
      return json({ success: true });
    }

    return new Response("fake auth route not found", { status: 404 });
  }
}

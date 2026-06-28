import type { AppType } from "@mbti/api/app";
import type {
  CreateTargetInput,
  SaveLlmConfigInput,
  SetUserProfileInput,
  UpdateTargetInput,
} from "@mbti/api/shared";
import { createAuthClient } from "better-auth/client";
import { hc } from "hono/client";

// Re-export the vocabulary/entities the frontend needs, so it gets them from the one
// SDK (it never depends on @mbti/api directly).
export { MBTI_TYPES, type Mbti, type Message, type Target } from "@mbti/api/shared";

/**
 * Typed API client (SDK) — the single entry every consumer uses: integration tests,
 * E2E, and the web frontend all talk to the backend through this. Business endpoints
 * are typed from the server's AppType via Hono's `hc` (no codegen); auth wraps Better
 * Auth's own client so the frontend has ONE SDK, not two.
 */
export interface ClientOptions {
  baseUrl: string;
  /**
   * Custom fetch. In integration tests this points at an in-memory app
   * (`app.request`); in the browser it's the real global fetch.
   */
  fetch?: typeof globalThis.fetch;
}

export class ApiError extends Error {
  constructor(public readonly status: number) {
    super(`API error: ${status}`);
    this.name = "ApiError";
  }
}

export function createClient(options: ClientOptions) {
  const client = hc<AppType>(options.baseUrl, options.fetch ? { fetch: options.fetch } : undefined);
  const doFetch = options.fetch ?? globalThis.fetch;
  const authClient = createAuthClient({
    baseURL: options.baseUrl,
    ...(options.fetch ? { fetchOptions: { customFetchImpl: options.fetch } } : {}),
  });

  return {
    targets: {
      async list() {
        const res = await client.api.targets.$get();
        if (!res.ok) throw new ApiError(res.status);
        return res.json();
      },
      async create(input: CreateTargetInput) {
        const res = await client.api.targets.$post({ json: input });
        if (!res.ok) throw new ApiError(res.status);
        return res.json();
      },
      async get(id: string) {
        const res = await client.api.targets[":id"].$get({ param: { id } });
        if (!res.ok) throw new ApiError(res.status);
        return res.json();
      },
      async update(id: string, input: UpdateTargetInput) {
        const res = await client.api.targets[":id"].$put({ param: { id }, json: input });
        if (!res.ok) throw new ApiError(res.status);
        return res.json();
      },
      async remove(id: string) {
        const res = await client.api.targets[":id"].$delete({ param: { id } });
        if (!res.ok) throw new ApiError(res.status);
      },
      /** The stored compatibility report, or `{ report: null }` if not generated yet. */
      async report(id: string) {
        const res = await client.api.targets[":id"].report.$get({ param: { id } });
        if (!res.ok) throw new ApiError(res.status);
        return res.json();
      },
      /** Generate (and persist) the compatibility report, then return it. */
      async generateReport(id: string) {
        const res = await client.api.targets[":id"].report.$post({ param: { id } });
        if (!res.ok) throw new ApiError(res.status);
        return res.json();
      },
      async messages(id: string) {
        const res = await client.api.targets[":id"].messages.$get({ param: { id } });
        if (!res.ok) throw new ApiError(res.status);
        return res.json();
      },
      /**
       * Streaming companion chat. Dedicated method (not hc): POSTs the message and
       * yields chunks over SSE — `reasoning` (the model's thinking) and `text` (the
       * answer). Pass `signal` (AbortController) to interrupt: aborting closes the
       * connection, which cancels the upstream generation on the server.
       */
      async *chatStream(
        id: string,
        content: string,
        opts?: { signal?: AbortSignal },
      ): AsyncIterable<{ type: "reasoning" | "text"; text: string }> {
        const res = await doFetch(`${options.baseUrl}/api/targets/${id}/chat`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ content }),
          signal: opts?.signal,
        });
        if (!res.ok || !res.body) throw new ApiError(res.status);

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          while (true) {
            const sep = buffer.indexOf("\n\n");
            if (sep === -1) break;
            const event = buffer.slice(0, sep);
            buffer = buffer.slice(sep + 2);
            const data = event
              .split("\n")
              .filter((line) => line.startsWith("data:"))
              .map((line) => line.slice(5).trim())
              .join("\n");
            if (!data) continue;
            const payload = JSON.parse(data) as {
              reasoning?: string;
              delta?: string;
              done?: boolean;
              error?: string;
            };
            if (payload.error) throw new ApiError(500);
            if (payload.done) return;
            if (typeof payload.reasoning === "string")
              yield { type: "reasoning", text: payload.reasoning };
            if (typeof payload.delta === "string") yield { type: "text", text: payload.delta };
          }
        }
      },
    },
    profile: {
      async get() {
        const res = await client.api.profile.$get();
        if (!res.ok) throw new ApiError(res.status);
        return res.json();
      },
      async set(input: SetUserProfileInput) {
        const res = await client.api.profile.$put({ json: input });
        if (!res.ok) throw new ApiError(res.status);
        return res.json();
      },
    },
    settings: {
      async getLlm() {
        const res = await client.api.settings.llm.$get();
        if (!res.ok) throw new ApiError(res.status);
        return res.json();
      },
      async saveLlm(input: SaveLlmConfigInput) {
        const res = await client.api.settings.llm.$put({ json: input });
        if (!res.ok) throw new ApiError(res.status);
        return res.json();
      },
      async testLlm(input: SaveLlmConfigInput) {
        const res = await client.api.settings.llm.test.$post({ json: input });
        if (!res.ok) throw new ApiError(res.status);
        return res.json();
      },
    },
    auth: {
      /** `callbackURL`: where the verification link lands after the email is verified
       * (an absolute frontend URL, e.g. `${origin}/verify`). */
      async signUp(input: { email: string; password: string; name: string; callbackURL?: string }) {
        const { data, error } = await authClient.signUp.email(input);
        if (error) throw new ApiError(error.status ?? 500);
        return data;
      },
      async signIn(input: { email: string; password: string }) {
        const { data, error } = await authClient.signIn.email(input);
        if (error) throw new ApiError(error.status ?? 500);
        return data;
      },
      async signOut() {
        const { error } = await authClient.signOut();
        if (error) throw new ApiError(error.status ?? 500);
      },
      /** Resend the verification email (e.g. the user never received it). */
      async resendVerification(input: { email: string; callbackURL?: string }) {
        const { data, error } = await authClient.sendVerificationEmail(input);
        if (error) throw new ApiError(error.status ?? 500);
        return data;
      },
      /** Forgot password: email a reset link. `redirectTo` is the frontend reset page
       * the link lands on (with the one-time token appended). */
      async requestPasswordReset(input: { email: string; redirectTo?: string }) {
        const { data, error } = await authClient.requestPasswordReset(input);
        if (error) throw new ApiError(error.status ?? 500);
        return data;
      },
      /** Complete the reset using the token from the emailed link. */
      async resetPassword(input: { newPassword: string; token: string }) {
        const { data, error } = await authClient.resetPassword(input);
        if (error) throw new ApiError(error.status ?? 500);
        return data;
      },
      async getSession() {
        const { data, error } = await authClient.getSession();
        if (error) throw new ApiError(error.status ?? 500);
        return data;
      },
    },
  };
}

export type MbtiClient = ReturnType<typeof createClient>;

import { createClient } from "@mbti/client";

/** Fired when a *protected* call returns 401 (session expired). The session provider
 * listens and bounces the user to /login. Auth endpoints are excluded so a wrong
 * password on sign-in is handled by the form, not treated as an expired session. */
export const UNAUTHORIZED_EVENT = "mbti:unauthorized";

function urlOf(input: RequestInfo | URL): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.href;
  return input.url;
}

const authAwareFetch: typeof globalThis.fetch = async (input, init) => {
  const res = await globalThis.fetch(input, init);
  if (res.status === 401 && !urlOf(input).includes("/api/auth/")) {
    window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
  }
  return res;
};

/**
 * The single SDK instance the whole frontend uses. Same-origin: in dev, Vite proxies
 * `/api` to the API server, so cookies (Better Auth sessions) are first-party.
 */
export const api = createClient({ baseUrl: window.location.origin, fetch: authAwareFetch });

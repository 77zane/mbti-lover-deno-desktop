import { FakeAuth } from "../api/src/adapters/auth/fake-auth.ts";
import { openDatabase } from "../api/src/adapters/db/sqlite.ts";
import { SqliteAppConfigRepository } from "../api/src/adapters/db/sqlite-app-config-repository.ts";
import { SqliteMessageRepository } from "../api/src/adapters/db/sqlite-message-repository.ts";
import { SqliteTargetMemoryRepository } from "../api/src/adapters/db/sqlite-target-memory-repository.ts";
import { SqliteTargetReportRepository } from "../api/src/adapters/db/sqlite-target-report-repository.ts";
import { SqliteTargetRepository } from "../api/src/adapters/db/sqlite-target-repository.ts";
import { SqliteUserProfileRepository } from "../api/src/adapters/db/sqlite-user-profile-repository.ts";
import { ConfigurableLLM } from "../api/src/adapters/llm/configurable-llm.ts";
import { OpenAiLlmProbe } from "../api/src/adapters/llm/openai-llm-probe.ts";
import { type AppDeps, createApp } from "../api/src/app.ts";

const webDistRoot = new URL("../web/dist/", import.meta.url);

function dataDbPath(): string {
  // %APPDATA%/mbti-lover/mbti.db — falls back to the user home if APPDATA is unset.
  const base = Deno.env.get("APPDATA") ?? Deno.env.get("HOME") ?? ".";
  const dir = `${base}/mbti-lover`;
  Deno.mkdirSync(dir, { recursive: true });
  return `${dir}/mbti.db`;
}

function buildDesktopDeps(): AppDeps {
  const db = openDatabase(dataDbPath());
  const appConfigRepo = new SqliteAppConfigRepository(db);
  return {
    targetRepo: new SqliteTargetRepository(db),
    userProfileRepo: new SqliteUserProfileRepository(db),
    messageRepo: new SqliteMessageRepository(db),
    targetMemoryRepo: new SqliteTargetMemoryRepository(db),
    targetReportRepo: new SqliteTargetReportRepository(db),
    appConfigRepo,
    auth: new FakeAuth({ userId: "desktop-dev" }, undefined, { enableAuthRoutes: true }),
    llm: new ConfigurableLLM(appConfigRepo),
    llmProbe: new OpenAiLlmProbe(),
  };
}

const api = createApp(buildDesktopDeps());

type DesktopDeno = typeof Deno & {
  BrowserWindow?: new (options?: {
    title?: string;
    width?: number;
    height?: number;
  }) => { executeJs(script: string): Promise<unknown> };
};

const desktopDeno = globalThis.Deno as DesktopDeno;

if (desktopDeno.BrowserWindow) {
  const win = new desktopDeno.BrowserWindow({
    title: "MBTI Lover",
    width: 1180,
    height: 760,
  });

  setTimeout(async () => {
    try {
      const result = await win.executeJs(
        "(() => ({ href: location.href, title: document.title, text: document.body?.innerText?.slice(0, 300) ?? '', html: document.body?.innerHTML?.slice(0, 300) ?? '' }))()",
      );
      console.log(`[desktop:render-check] ${JSON.stringify(result)}`);
    } catch (error) {
      console.error("[desktop:render-check-failed]", error);
    }
  }, 2500);
}

function contentType(pathname: string): string {
  if (pathname.endsWith(".html")) return "text/html; charset=utf-8";
  if (pathname.endsWith(".js")) return "text/javascript; charset=utf-8";
  if (pathname.endsWith(".css")) return "text/css; charset=utf-8";
  if (pathname.endsWith(".json")) return "application/json; charset=utf-8";
  if (pathname.endsWith(".svg")) return "image/svg+xml";
  if (pathname.endsWith(".png")) return "image/png";
  if (pathname.endsWith(".jpg") || pathname.endsWith(".jpeg")) return "image/jpeg";
  if (pathname.endsWith(".webp")) return "image/webp";
  if (pathname.endsWith(".ico")) return "image/x-icon";
  return "application/octet-stream";
}

async function readAsset(pathname: string): Promise<Response | undefined> {
  const decoded = decodeURIComponent(pathname);
  if (decoded.split("/").includes("..")) {
    return new Response("Bad request", { status: 400 });
  }

  const assetPath = decoded === "/" ? "/index.html" : decoded;
  const assetUrl = new URL(`.${assetPath}`, webDistRoot);

  try {
    const body = await Deno.readFile(assetUrl);
    return new Response(body, {
      headers: {
        "content-type": contentType(assetPath),
        "cache-control": assetPath.includes("/assets/")
          ? "public, max-age=31536000, immutable"
          : "no-store",
      },
    });
  } catch (error) {
    if (error instanceof Deno.errors.NotFound) return undefined;
    throw error;
  }
}

async function serveWeb(pathname: string): Promise<Response> {
  const asset = await readAsset(pathname);
  if (asset) return asset;

  const fallback = await readAsset("/");
  if (fallback) return fallback;

  return new Response(
    "Web build not found. Run `pnpm --filter @mbti/web build` before starting the desktop app.",
    { status: 500, headers: { "content-type": "text/plain; charset=utf-8" } },
  );
}

Deno.serve(async (request) => {
  const url = new URL(request.url);

  if (url.pathname === "/api/desktop/health") {
    return Response.json({
      ok: true,
      mode: "deno-desktop-mvp",
      storage: "sqlite",
      auth: "fake",
      llm: "configurable",
    });
  }

  if (url.pathname.startsWith("/api/")) {
    return api.fetch(request);
  }

  return serveWeb(url.pathname);
});

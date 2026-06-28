import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { MissingApiKeyError } from "../domain/app-config";
import { saveLlmConfigSchema } from "../shared";
import type { AppEnv } from "./env";

/** Thin HTTP layer for app settings (LLM config). Reads appConfigService from context. */
export const settingsRoutes = new Hono<AppEnv>()
  .get("/llm", async (c) => {
    if (!c.var.user) return c.json({ error: "unauthorized" }, 401);
    return c.json(await c.var.appConfigService.getLlmPublic());
  })
  .put("/llm", zValidator("json", saveLlmConfigSchema), async (c) => {
    if (!c.var.user) return c.json({ error: "unauthorized" }, 401);
    try {
      await c.var.appConfigService.saveLlm(c.req.valid("json"));
    } catch (err) {
      if (err instanceof MissingApiKeyError) return c.json({ error: "api_key_required" }, 400);
      throw err;
    }
    return c.json(await c.var.appConfigService.getLlmPublic());
  })
  .post("/llm/test", zValidator("json", saveLlmConfigSchema), async (c) => {
    if (!c.var.user) return c.json({ error: "unauthorized" }, 401);
    try {
      return c.json(await c.var.appConfigService.testLlm(c.req.valid("json")));
    } catch (err) {
      if (err instanceof MissingApiKeyError) return c.json({ error: "api_key_required" }, 400);
      throw err;
    }
  });

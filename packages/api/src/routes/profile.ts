import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { setUserProfileSchema } from "../shared";
import type { AppEnv } from "./env";

/** The current user's own profile (their MBTI). Reads the user from the session. */
export const profileRoutes = new Hono<AppEnv>()
  .get("/", async (c) => {
    const user = c.var.user;
    if (!user) return c.json({ error: "unauthorized" }, 401);
    return c.json(await c.var.userProfileService.get(user.userId));
  })
  .put("/", zValidator("json", setUserProfileSchema), async (c) => {
    const user = c.var.user;
    if (!user) return c.json({ error: "unauthorized" }, 401);
    const before = await c.var.userProfileService.get(user.userId);
    const profile = await c.var.userProfileService.set(user.userId, c.req.valid("json"));
    // Own MBTI feeds every target's report + chat — but only an actual change matters.
    if (before.mbti !== profile.mbti) {
      const targets = await c.var.targetService.list(user.userId);
      await Promise.all(
        targets.flatMap((t) => [
          c.var.reportService.clearForTarget(t.id),
          c.var.chatService.noteMbtiChange(t.id, `用户的 MBTI 已更新为 ${profile.mbti}`),
        ]),
      );
    }
    return c.json(profile);
  });

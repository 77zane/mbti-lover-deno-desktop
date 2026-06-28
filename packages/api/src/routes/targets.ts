import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { streamSSE } from "hono/streaming";
import { chatMessageSchema, createTargetSchema, updateTargetSchema } from "../shared";
import type { AppEnv } from "./env";

/** Thin HTTP layer — reads the service + session from context, never touches an adapter. */
export const targetRoutes = new Hono<AppEnv>()
  .get("/", async (c) => {
    const user = c.var.user;
    if (!user) return c.json({ error: "unauthorized" }, 401);
    return c.json(await c.var.targetService.list(user.userId));
  })
  .post("/", zValidator("json", createTargetSchema), async (c) => {
    const user = c.var.user;
    if (!user) return c.json({ error: "unauthorized" }, 401);
    const target = await c.var.targetService.create(user.userId, c.req.valid("json"));
    return c.json(target, 201);
  })
  .get("/:id", async (c) => {
    const user = c.var.user;
    if (!user) return c.json({ error: "unauthorized" }, 401);
    const target = await c.var.targetService.get(user.userId, c.req.param("id"));
    if (!target) return c.json({ error: "target not found" }, 404);
    return c.json(target);
  })
  .put("/:id", zValidator("json", updateTargetSchema), async (c) => {
    const user = c.var.user;
    if (!user) return c.json({ error: "unauthorized" }, 401);
    const id = c.req.param("id");
    const before = await c.var.targetService.get(user.userId, id);
    const target = await c.var.targetService.update(user.userId, id, c.req.valid("json"));
    if (!target) return c.json({ error: "target not found" }, 404);
    // Only an actual MBTI change invalidates the report + flags the chat (this target).
    if (before && before.mbti !== target.mbti) {
      await c.var.reportService.clearForTarget(target.id);
      await c.var.chatService.noteMbtiChange(
        target.id,
        `对方「${target.nickname}」的 MBTI 已更新为 ${target.mbti}`,
      );
    }
    return c.json(target);
  })
  .delete("/:id", async (c) => {
    const user = c.var.user;
    if (!user) return c.json({ error: "unauthorized" }, 401);
    const deleted = await c.var.targetService.remove(user.userId, c.req.param("id"));
    if (!deleted) return c.json({ error: "target not found" }, 404);
    return c.body(null, 204);
  })
  .get("/:id/report", async (c) => {
    const user = c.var.user;
    if (!user) return c.json({ error: "unauthorized" }, 401);
    const target = await c.var.targetService.get(user.userId, c.req.param("id"));
    if (!target) return c.json({ error: "target not found" }, 404);
    const report = await c.var.reportService.get(target.id);
    return c.json({ report: report?.content ?? null }); // null = not generated yet
  })
  .post("/:id/report", async (c) => {
    const user = c.var.user;
    if (!user) return c.json({ error: "unauthorized" }, 401);
    const target = await c.var.targetService.get(user.userId, c.req.param("id"));
    if (!target) return c.json({ error: "target not found" }, 404);
    const profile = await c.var.userProfileService.get(user.userId);
    if (!profile.mbti) return c.json({ error: "set your own MBTI first" }, 400);
    if (!(await c.var.appConfigService.getLlm()))
      return c.json({ error: "llm_not_configured" }, 409);
    const result = await c.var.reportService.generate({ selfMbti: profile.mbti, target });
    return c.json(result);
  })
  .get("/:id/messages", async (c) => {
    const user = c.var.user;
    if (!user) return c.json({ error: "unauthorized" }, 401);
    const target = await c.var.targetService.get(user.userId, c.req.param("id"));
    if (!target) return c.json({ error: "target not found" }, 404);
    return c.json(await c.var.chatService.history(target.id));
  })
  .post("/:id/chat", zValidator("json", chatMessageSchema), async (c) => {
    const user = c.var.user;
    if (!user) return c.json({ error: "unauthorized" }, 401);
    const target = await c.var.targetService.get(user.userId, c.req.param("id"));
    if (!target) return c.json({ error: "target not found" }, 404);
    const profile = await c.var.userProfileService.get(user.userId);
    if (!profile.mbti) return c.json({ error: "set your own MBTI first" }, 400);
    if (!(await c.var.appConfigService.getLlm()))
      return c.json({ error: "llm_not_configured" }, 409);
    // Capture before the closure: property narrowing doesn't survive into it.
    const selfMbti = profile.mbti;
    const { content } = c.req.valid("json");

    // SSE events (one JSON each): {reasoning} (thinking) / {delta} (answer) repeated,
    // then {done}; {error} on real failure. Client disconnect aborts upstream via the
    // request signal — the partial reply is persisted by ChatService.
    return streamSSE(c, async (stream) => {
      try {
        for await (const chunk of c.var.chatService.streamReply(
          { target, selfMbti, content },
          c.req.raw.signal,
        )) {
          const event =
            chunk.type === "reasoning" ? { reasoning: chunk.text } : { delta: chunk.text };
          await stream.writeSSE({ data: JSON.stringify(event) });
        }
        await stream.writeSSE({ data: JSON.stringify({ done: true }) });
      } catch {
        if (!c.req.raw.signal.aborted) {
          await stream
            .writeSSE({ data: JSON.stringify({ error: "generation failed" }) })
            .catch(() => {});
        }
      }
    });
  });

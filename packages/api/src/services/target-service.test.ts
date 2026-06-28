import { describe, expect, it } from "vitest";
import { InMemoryTargetRepository } from "../adapters/db/in-memory-target-repository";
import { TargetService } from "./target-service";

/** Unit test: inject the in-memory port impl — no DB, pure node. */
describe("TargetService", () => {
  it("creates a target and lists it back through the port", async () => {
    const service = new TargetService(new InMemoryTargetRepository());

    const created = await service.create("u1", { nickname: "小红", mbti: "ENFP" });
    const all = await service.list("u1");

    expect(created.stage).toBe("acquaintance");
    expect(all).toHaveLength(1);
    expect(all[0]?.nickname).toBe("小红");
  });

  it("scopes targets per user — one user never sees another's", async () => {
    const service = new TargetService(new InMemoryTargetRepository());

    await service.create("u1", { nickname: "小红", mbti: "ENFP" });
    await service.create("u2", { nickname: "小蓝", mbti: "INTJ" });

    expect(await service.list("u1")).toHaveLength(1);
    expect((await service.list("u2"))[0]?.nickname).toBe("小蓝");
  });

  it("edits a target's fields, leaving the rest unchanged", async () => {
    const service = new TargetService(new InMemoryTargetRepository());
    const created = await service.create("u1", { nickname: "小红", mbti: "ENFP" });

    const updated = await service.update("u1", created.id, { mbti: "INFP" });

    expect(updated?.mbti).toBe("INFP");
    expect(updated?.nickname).toBe("小红"); // untouched
    expect((await service.get("u1", created.id))?.mbti).toBe("INFP");
  });

  it("deletes a target so it no longer lists", async () => {
    const service = new TargetService(new InMemoryTargetRepository());
    const created = await service.create("u1", { nickname: "小红", mbti: "ENFP" });

    expect(await service.remove("u1", created.id)).toBe(true);
    expect(await service.list("u1")).toHaveLength(0);
    expect(await service.remove("u1", created.id)).toBe(false); // already gone
  });

  it("won't edit or delete another user's target (scoped, returns null/false)", async () => {
    const service = new TargetService(new InMemoryTargetRepository());
    const created = await service.create("u1", { nickname: "小红", mbti: "ENFP" });

    expect(await service.update("u2", created.id, { nickname: "x" })).toBeNull();
    expect(await service.remove("u2", created.id)).toBe(false);
    expect((await service.get("u1", created.id))?.nickname).toBe("小红"); // intact
  });
});

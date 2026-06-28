import { describe, expect, it } from "vitest";
import { createTargetSchema, targetSchema } from "./target";

describe("createTargetSchema", () => {
  it("accepts a valid target payload", () => {
    const r = createTargetSchema.safeParse({ nickname: "小红", mbti: "ENFP" });
    expect(r.success).toBe(true);
  });

  it("rejects an unknown MBTI type", () => {
    const r = createTargetSchema.safeParse({ nickname: "小红", mbti: "XXXX" });
    expect(r.success).toBe(false);
  });

  it("rejects an empty nickname", () => {
    const r = createTargetSchema.safeParse({ nickname: "", mbti: "INTJ" });
    expect(r.success).toBe(false);
  });
});

describe("targetSchema", () => {
  it("defaults stage to acquaintance", () => {
    const r = targetSchema.parse({
      id: "t1",
      nickname: "小李",
      mbti: "ISTP",
      createdAt: "2026-06-20T00:00:00.000Z",
    });
    expect(r.stage).toBe("acquaintance");
  });
});

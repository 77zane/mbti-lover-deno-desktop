import { describe, expect, it } from "vitest";
import { llmConfigSchema, saveLlmConfigSchema } from "./app-config";

describe("app-config schemas", () => {
  it("accepts a full valid LLM config", () => {
    const r = llmConfigSchema.safeParse({
      baseURL: "https://api.example.com/v1",
      apiKey: "sk-123",
      model: "gpt-x",
    });
    expect(r.success).toBe(true);
  });

  it("rejects a non-URL baseURL", () => {
    const r = llmConfigSchema.safeParse({ baseURL: "not-a-url", apiKey: "k", model: "m" });
    expect(r.success).toBe(false);
  });

  it("allows save input with an omitted apiKey (keep existing)", () => {
    const r = saveLlmConfigSchema.safeParse({ baseURL: "https://a.co/v1", model: "m" });
    expect(r.success).toBe(true);
  });
});

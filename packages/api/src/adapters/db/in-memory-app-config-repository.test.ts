import { describe, expect, it } from "vitest";
import { InMemoryAppConfigRepository } from "./in-memory-app-config-repository";

describe("InMemoryAppConfigRepository", () => {
  it("returns null before anything is saved", async () => {
    const repo = new InMemoryAppConfigRepository();
    expect(await repo.getLlm()).toBeNull();
  });

  it("persists and returns a copy of the saved config", async () => {
    const repo = new InMemoryAppConfigRepository();
    await repo.saveLlm({ baseURL: "https://a.co/v1", apiKey: "k", model: "m" });
    const got = await repo.getLlm();
    expect(got).toEqual({ baseURL: "https://a.co/v1", apiKey: "k", model: "m" });
  });
});

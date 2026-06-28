import { describe, expect, it } from "vitest";
import { InMemoryAppConfigRepository } from "../db/in-memory-app-config-repository";
import { LLMNotConfiguredError } from "../../domain/llm";
import { ConfigurableLLM } from "./configurable-llm";

describe("ConfigurableLLM", () => {
  it("throws LLMNotConfiguredError when no config is saved (complete)", async () => {
    const llm = new ConfigurableLLM(new InMemoryAppConfigRepository());
    await expect(llm.complete([{ role: "user", content: "hi" }])).rejects.toBeInstanceOf(
      LLMNotConfiguredError,
    );
  });

  it("throws LLMNotConfiguredError when no config is saved (stream)", async () => {
    const llm = new ConfigurableLLM(new InMemoryAppConfigRepository());
    await expect(async () => {
      for await (const _ of llm.stream([{ role: "user", content: "hi" }])) {
        // unreachable
      }
    }).rejects.toBeInstanceOf(LLMNotConfiguredError);
  });
});

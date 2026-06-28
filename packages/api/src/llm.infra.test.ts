import { describe, expect, it } from "vitest";
import { OpenAICompatibleLLM } from "./adapters/llm/openai-compatible-llm";

/**
 * Live LLM check against the real OpenAI-compatible endpoint. Gated on LLM_* env —
 * skipped when unset, so the default `pnpm test` stays offline and green. Run with the
 * provider configured (e.g. load packages/api/.env) to validate a real completion.
 */
const { LLM_BASE_URL, LLM_API_KEY, LLM_MODEL } = process.env;
const configured = Boolean(LLM_BASE_URL && LLM_API_KEY && LLM_MODEL);

describe.skipIf(!configured)("LLM — real OpenAI-compatible call", () => {
  it("completes a trivial prompt with non-empty text", async () => {
    const llm = new OpenAICompatibleLLM({
      baseURL: LLM_BASE_URL as string,
      apiKey: LLM_API_KEY as string,
      model: LLM_MODEL as string,
    });
    const out = await llm.complete([{ role: "user", content: "只回复两个字:你好" }]);
    expect(out.trim().length).toBeGreaterThan(0);
  }, 30_000);

  it("streams a real completion as non-empty deltas", async () => {
    const llm = new OpenAICompatibleLLM({
      baseURL: LLM_BASE_URL as string,
      apiKey: LLM_API_KEY as string,
      model: LLM_MODEL as string,
    });
    let out = "";
    for await (const chunk of llm.stream([{ role: "user", content: "用一句话回复:你好" }])) {
      if (chunk.type === "text") out += chunk.text;
    }
    expect(out.trim().length).toBeGreaterThan(0);
  }, 30_000);
});

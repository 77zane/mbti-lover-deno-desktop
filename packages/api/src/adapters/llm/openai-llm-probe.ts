import type { LlmProbe } from "../../domain/llm";
import type { LlmConfig } from "../../shared";
import { OpenAICompatibleLLM } from "./openai-compatible-llm";

/** Real probe: build a one-off client and make a tiny completion to verify the config. */
export class OpenAiLlmProbe implements LlmProbe {
  async probe(config: LlmConfig): Promise<{ ok: boolean; error?: string }> {
    try {
      await new OpenAICompatibleLLM(config).complete([{ role: "user", content: "ping" }]);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: (err as Error)?.message?.slice(0, 300) ?? "unknown error" };
    }
  }
}

import type { AppConfigRepository } from "../../domain/app-config";
import {
  type LLMMessage,
  LLMNotConfiguredError,
  type LLMPort,
  type LLMStreamChunk,
} from "../../domain/llm";
import { OpenAICompatibleLLM } from "./openai-compatible-llm";

/**
 * LLMPort that reads its provider config at call time from an AppConfigRepository.
 * Caches the underlying OpenAI-compatible client and rebuilds it only when the
 * (baseURL, apiKey, model) triple changes — so saving new settings takes effect on the
 * next call with no restart. Throws LLMNotConfiguredError when nothing is configured.
 */
export class ConfigurableLLM implements LLMPort {
  private cached: { key: string; llm: OpenAICompatibleLLM } | null = null;

  constructor(private readonly config: AppConfigRepository) {}

  private async resolve(): Promise<OpenAICompatibleLLM> {
    const cfg = await this.config.getLlm();
    if (!cfg) throw new LLMNotConfiguredError();
    const key = `${cfg.baseURL} ${cfg.apiKey} ${cfg.model}`;
    if (!this.cached || this.cached.key !== key) {
      this.cached = { key, llm: new OpenAICompatibleLLM(cfg) };
    }
    return this.cached.llm;
  }

  async complete(messages: LLMMessage[]): Promise<string> {
    return (await this.resolve()).complete(messages);
  }

  async *stream(messages: LLMMessage[], signal?: AbortSignal): AsyncIterable<LLMStreamChunk> {
    const llm = await this.resolve();
    yield* llm.stream(messages, signal);
  }
}

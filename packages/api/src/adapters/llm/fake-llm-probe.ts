import type { LlmProbe } from "../../domain/llm";
import type { LlmConfig } from "../../shared";

/** Fake probe for tests — returns a preset result without any network call. */
export class FakeLlmProbe implements LlmProbe {
  constructor(private readonly result: { ok: boolean; error?: string } = { ok: true }) {}
  probe(_config: LlmConfig): Promise<{ ok: boolean; error?: string }> {
    return Promise.resolve(this.result);
  }
}

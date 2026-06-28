import type { AppConfigRepository } from "../../domain/app-config";
import type { LlmConfig } from "../../shared";

/** In-memory AppConfigRepository for DI-based tests and local dev. */
export class InMemoryAppConfigRepository implements AppConfigRepository {
  private llm: LlmConfig | null = null;

  getLlm(): Promise<LlmConfig | null> {
    return Promise.resolve(this.llm ? { ...this.llm } : null);
  }

  saveLlm(cfg: LlmConfig): Promise<void> {
    this.llm = { ...cfg };
    return Promise.resolve();
  }
}

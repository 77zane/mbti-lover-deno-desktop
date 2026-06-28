import type { LlmConfig } from "../shared";

/**
 * Port: persistence for global app configuration (currently just the LLM connection).
 * One row total — this is a single-user desktop app.
 */
export interface AppConfigRepository {
  getLlm(): Promise<LlmConfig | null>;
  saveLlm(cfg: LlmConfig): Promise<void>;
}

/** Thrown when a save/test is attempted with no apiKey and none stored to fall back on. */
export class MissingApiKeyError extends Error {
  constructor(message = "apiKey is required") {
    super(message);
    this.name = "MissingApiKeyError";
  }
}

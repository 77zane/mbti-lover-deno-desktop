import type { DatabaseSync } from "node:sqlite";
import type { AppConfigRepository } from "../../domain/app-config";
import type { LlmConfig } from "../../shared";

/** SQLite-backed AppConfigRepository — a single row (id = 1). */
export class SqliteAppConfigRepository implements AppConfigRepository {
  constructor(private readonly db: DatabaseSync) {}

  getLlm(): Promise<LlmConfig | null> {
    const row = this.db
      .prepare("SELECT base_url, api_key, model FROM app_config WHERE id = 1")
      .get() as { base_url: string; api_key: string; model: string } | undefined;
    return Promise.resolve(
      row ? { baseURL: row.base_url, apiKey: row.api_key, model: row.model } : null,
    );
  }

  saveLlm(cfg: LlmConfig): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO app_config (id, base_url, api_key, model) VALUES (1, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET base_url = excluded.base_url,
           api_key = excluded.api_key, model = excluded.model`,
      )
      .run(cfg.baseURL, cfg.apiKey, cfg.model);
    return Promise.resolve();
  }
}

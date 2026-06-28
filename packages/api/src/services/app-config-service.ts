import { type AppConfigRepository, MissingApiKeyError } from "../domain/app-config";
import type { LlmProbe } from "../domain/llm";
import type { LlmConfig, LlmConfigPublic, SaveLlmConfigInput } from "../shared";

/**
 * Business logic for app configuration. Resolves the effective apiKey (empty input
 * keeps the stored key), exposes a public view that never leaks the key, and probes
 * arbitrary config for the settings "test connection".
 */
export class AppConfigService {
  constructor(
    private readonly repo: AppConfigRepository,
    private readonly probe: LlmProbe,
  ) {}

  getLlm(): Promise<LlmConfig | null> {
    return this.repo.getLlm();
  }

  async getLlmPublic(): Promise<LlmConfigPublic> {
    const cfg = await this.repo.getLlm();
    return { baseURL: cfg?.baseURL ?? "", model: cfg?.model ?? "", hasApiKey: !!cfg };
  }

  async saveLlm(input: SaveLlmConfigInput): Promise<void> {
    await this.repo.saveLlm(await this.resolve(input));
  }

  testLlm(input: SaveLlmConfigInput): Promise<{ ok: boolean; error?: string }> {
    return this.resolve(input).then((cfg) => this.probe.probe(cfg));
  }

  /** apiKey empty → fall back to the stored key; none stored → MissingApiKeyError. */
  private async resolve(input: SaveLlmConfigInput): Promise<LlmConfig> {
    const apiKey = input.apiKey?.trim();
    if (apiKey) return { baseURL: input.baseURL, apiKey, model: input.model };
    const existing = await this.repo.getLlm();
    if (!existing) throw new MissingApiKeyError();
    return { baseURL: input.baseURL, apiKey: existing.apiKey, model: input.model };
  }
}

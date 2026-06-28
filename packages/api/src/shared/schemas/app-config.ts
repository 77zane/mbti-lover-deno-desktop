import { z } from "zod";

/** Full LLM connection config (stored). */
export const llmConfigSchema = z.object({
  baseURL: z.string().url(),
  apiKey: z.string().min(1),
  model: z.string().min(1),
});
export type LlmConfig = z.infer<typeof llmConfigSchema>;

/** Save input: apiKey optional — empty means "keep the stored key". */
export const saveLlmConfigSchema = z.object({
  baseURL: z.string().url(),
  apiKey: z.string().optional(),
  model: z.string().min(1),
});
export type SaveLlmConfigInput = z.infer<typeof saveLlmConfigSchema>;

/** What GET returns — never the apiKey itself. */
export const llmConfigPublicSchema = z.object({
  baseURL: z.string(),
  model: z.string(),
  hasApiKey: z.boolean(),
});
export type LlmConfigPublic = z.infer<typeof llmConfigPublicSchema>;

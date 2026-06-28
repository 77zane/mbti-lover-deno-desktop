import type { LlmConfig } from "../shared";

/** A single chat message, mirroring the OpenAI chat shape (provider-agnostic). */
export interface LLMMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

/** A streamed piece: the model's reasoning ("thinking") or the answer text. */
export type LLMStreamChunk = { type: "reasoning"; text: string } | { type: "text"; text: string };

/**
 * Port: an LLM behind an OpenAI-compatible contract. Business code builds messages
 * (via the prompts/ layer) and calls this — it never touches a concrete SDK.
 */
export interface LLMPort {
  /** One-shot completion — returns the full text (used by the report). */
  complete(messages: LLMMessage[]): Promise<string>;
  /**
   * Streaming completion for chat. Yields reasoning + text chunks as they arrive.
   * Pass an AbortSignal to cancel the upstream generation (stops further tokens/cost).
   */
  stream(messages: LLMMessage[], signal?: AbortSignal): AsyncIterable<LLMStreamChunk>;
}

/**
 * Thrown when the prompt exceeds the model's context window. The caller should shrink
 * the input (compress history) and retry. Adapters map provider-specific 400s to this.
 */
export class ContextOverflowError extends Error {
  constructor(message = "context length exceeded") {
    super(message);
    this.name = "ContextOverflowError";
  }
}

/** Thrown when an LLM call is made but no provider is configured yet. */
export class LLMNotConfiguredError extends Error {
  constructor(message = "LLM is not configured") {
    super(message);
    this.name = "LLMNotConfiguredError";
  }
}

/**
 * Port: validate an arbitrary (possibly unsaved) LLM config by making a minimal call.
 * Lets the settings "test connection" probe values without persisting them first.
 */
export interface LlmProbe {
  probe(config: LlmConfig): Promise<{ ok: boolean; error?: string }>;
}

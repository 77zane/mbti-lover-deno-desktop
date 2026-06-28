import OpenAI from "openai";
import type { ChatCompletionMessageParam } from "openai/resources/chat/completions";
import {
  ContextOverflowError,
  type LLMMessage,
  type LLMPort,
  type LLMStreamChunk,
} from "../../domain/llm";

const OVERFLOW_RE =
  /context length|maximum context|reduce the length|too long|context_length_exceeded/i;

/**
 * Log the raw error (to learn real shapes through the gateway) and map context-window
 * 400s to ContextOverflowError; otherwise return the original error to rethrow.
 */
function classifyError(err: unknown): unknown {
  const api = err instanceof OpenAI.APIError ? err : undefined;
  console.error("[llm] request error", {
    name: (err as Error)?.name,
    status: api?.status,
    code: api?.code,
    message: (err as Error)?.message?.slice(0, 300),
  });
  if (api && api.status === 400 && OVERFLOW_RE.test(api.message ?? "")) {
    return new ContextOverflowError(api.message);
  }
  return err;
}

interface OpenAICompatibleLLMOpts {
  baseURL: string;
  apiKey: string;
  model: string;
}

/**
 * Real LLM adapter against any OpenAI-compatible endpoint (DeepSeek/opencode zen/…),
 * configured by base URL + key + model. Swapping providers = change config, not code.
 */
export class OpenAICompatibleLLM implements LLMPort {
  private readonly client: OpenAI;

  constructor(private readonly opts: OpenAICompatibleLLMOpts) {
    // Use Node's global fetch: the SDK's default keep-alive agent triggers
    // "Premature close" against some gateways (e.g. opencode zen); global fetch doesn't.
    this.client = new OpenAI({
      baseURL: opts.baseURL,
      apiKey: opts.apiKey,
      // @ts-ignore Deno's RequestInfo includes URLLike which is incompatible with the OpenAI SDK's Fetch type; safe at runtime.
      fetch: globalThis.fetch,
    });
  }

  async complete(messages: LLMMessage[]): Promise<string> {
    let res: OpenAI.Chat.Completions.ChatCompletion;
    try {
      res = await this.client.chat.completions.create({
        model: this.opts.model,
        messages: messages as ChatCompletionMessageParam[],
      });
    } catch (err) {
      throw classifyError(err);
    }
    return res.choices[0]?.message?.content ?? "";
  }

  async *stream(messages: LLMMessage[], signal?: AbortSignal): AsyncIterable<LLMStreamChunk> {
    let stream: Awaited<ReturnType<typeof this.client.chat.completions.create>>;
    try {
      stream = await this.client.chat.completions.create(
        {
          model: this.opts.model,
          messages: messages as ChatCompletionMessageParam[],
          stream: true,
        },
        { signal },
      );
    } catch (err) {
      throw classifyError(err);
    }
    for await (const chunk of stream as AsyncIterable<OpenAI.Chat.Completions.ChatCompletionChunk>) {
      // reasoning_content is a provider extension (DeepSeek) not in the SDK types.
      const delta = chunk.choices[0]?.delta as
        | { content?: string | null; reasoning_content?: string | null }
        | undefined;
      if (delta?.reasoning_content) yield { type: "reasoning", text: delta.reasoning_content };
      if (delta?.content) yield { type: "text", text: delta.content };
    }
  }
}

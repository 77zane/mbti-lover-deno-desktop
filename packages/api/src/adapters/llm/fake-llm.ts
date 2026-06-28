import {
  ContextOverflowError,
  type LLMMessage,
  type LLMPort,
  type LLMStreamChunk,
} from "../../domain/llm";

/**
 * In-memory LLM for tests/dev: returns canned text (no network, no API key) and
 * records the last messages. `overflowOnce` makes the next stream throw a
 * ContextOverflowError once, to exercise the compress-and-retry fallback.
 */
export class FakeLLM implements LLMPort {
  lastMessages: LLMMessage[] = [];
  private overflowOnce: boolean;

  constructor(
    private readonly reply = "（示例报告内容）",
    opts: { overflowOnce?: boolean } = {},
  ) {
    this.overflowOnce = opts.overflowOnce ?? false;
  }

  complete(messages: LLMMessage[]): Promise<string> {
    this.lastMessages = messages;
    return Promise.resolve(this.reply);
  }

  async *stream(messages: LLMMessage[], _signal?: AbortSignal): AsyncIterable<LLMStreamChunk> {
    this.lastMessages = messages;
    if (this.overflowOnce) {
      this.overflowOnce = false;
      throw new ContextOverflowError("fake overflow");
    }
    // A reasoning chunk then the reply in two text chunks — exercises both paths.
    yield { type: "reasoning", text: "（思考中）" };
    const mid = Math.ceil(this.reply.length / 2);
    yield { type: "text", text: this.reply.slice(0, mid) };
    yield { type: "text", text: this.reply.slice(mid) };
  }
}

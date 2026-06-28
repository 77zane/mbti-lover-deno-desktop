import { ContextOverflowError, type LLMPort, type LLMStreamChunk } from "../domain/llm";
import type { MessageRepository } from "../domain/message";
import type { TargetMemoryRepository } from "../domain/target-memory";
import { buildChatAdvicePrompt } from "../prompts/chat-advice";
import { buildConversationSummaryPrompt } from "../prompts/conversation-summary";
import type { Mbti, Message, Target } from "../shared";

/** Turns kept verbatim; older ones fold into the rolling summary on compaction. */
const RECENT_KEEP = 10;
/** Resuming after this gap compacts (cache is cold, so restructuring is free). */
const GAP_MS = 12 * 60 * 60 * 1000;

/**
 * Companion chat for one target. Persists the user message, streams the reply, and
 * persists it (partial included, via finally). Long history is compressed into a
 * rolling summary (stored per target) so the prompt stays bounded — triggered on a
 * >12h gap and as a fallback when the model reports a context overflow.
 */
export class ChatService {
  constructor(
    private readonly messages: MessageRepository,
    private readonly memory: TargetMemoryRepository,
    private readonly llm: LLMPort,
  ) {}

  history(targetId: string): Promise<Message[]> {
    return this.messages.listByTarget(targetId);
  }

  async *streamReply(
    input: { target: Target; selfMbti: Mbti; content: string },
    signal?: AbortSignal,
  ): AsyncIterable<LLMStreamChunk> {
    const { target, selfMbti, content } = input;

    // Gap since the previous message (before appending the new one).
    const prior = await this.messages.listByTarget(target.id);
    const last = prior.at(-1);
    const gapMs = last ? Date.now() - Date.parse(last.createdAt) : 0;

    await this.messages.append(target.id, "user", content);
    if (gapMs > GAP_MS) await this.compress(target, selfMbti);

    // Surface a pending MBTI-change notice once, then clear it.
    const notice = (await this.memory.get(target.id))?.mbtiNotice ?? null;
    if (notice) await this.memory.clearMbtiNotice(target.id);

    let full = "";
    try {
      for (let attempt = 0; attempt < 2; attempt++) {
        const prompt = await this.buildPrompt(target, selfMbti, notice);
        try {
          for await (const chunk of this.llm.stream(prompt, signal)) {
            if (chunk.type === "text") full += chunk.text;
            yield chunk;
          }
          return;
        } catch (err) {
          // Overflow before any output → compress and retry once (transparent to user).
          if (err instanceof ContextOverflowError && full === "" && attempt === 0) {
            await this.compress(target, selfMbti);
            continue;
          }
          throw err;
        }
      }
    } finally {
      if (full.length > 0) await this.messages.append(target.id, "assistant", full);
    }
  }

  /** Queue a one-shot MBTI-change notice for the next chat turn (set on an actual change). */
  noteMbtiChange(targetId: string, notice: string): Promise<void> {
    return this.memory.setMbtiNotice(targetId, notice);
  }

  /** prompt = persona + MBTIs (+ change notice) + rolling summary + turns after watermark. */
  private async buildPrompt(target: Target, selfMbti: Mbti, mbtiNotice: string | null) {
    const mem = await this.memory.get(target.id);
    const all = await this.messages.listByTarget(target.id);
    const through = mem?.summaryThrough ? Date.parse(mem.summaryThrough) : 0;
    const recent = through ? all.filter((m) => Date.parse(m.createdAt) > through) : all;
    return buildChatAdvicePrompt({
      selfMbti,
      targetMbti: target.mbti,
      nickname: target.nickname,
      summary: mem?.summary ?? null,
      mbtiNotice,
      history: recent,
    });
  }

  /** Fold everything except the last RECENT_KEEP unsummarized turns into the summary.
   * Passes the current MBTI so the summary records the latest types (override on change). */
  private async compress(target: Target, selfMbti: Mbti): Promise<void> {
    const mem = await this.memory.get(target.id);
    const all = await this.messages.listByTarget(target.id);
    const through = mem?.summaryThrough ? Date.parse(mem.summaryThrough) : 0;
    const unsummarized = all.filter((m) => Date.parse(m.createdAt) > through);
    if (unsummarized.length <= RECENT_KEEP) return; // nothing worth folding

    const toFold = unsummarized.slice(0, unsummarized.length - RECENT_KEEP);
    const summary = await this.llm.complete(
      buildConversationSummaryPrompt({
        priorSummary: mem?.summary ?? null,
        messages: toFold,
        selfMbti,
        targetMbti: target.mbti,
        nickname: target.nickname,
      }),
    );
    await this.memory.save(target.id, {
      summary,
      summaryThrough: toFold[toFold.length - 1]?.createdAt ?? null,
    });
  }
}

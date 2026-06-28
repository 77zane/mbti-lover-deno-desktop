/**
 * Per-target conversation memory. Holds the rolling summary used to compress long
 * chats, plus a one-shot MBTI-change notice. One row per target.
 */
export interface TargetMemory {
  /** Rolling summary of older turns (null until first compression). */
  summary: string | null;
  /** Watermark: the summary covers messages with createdAt <= this ISO timestamp. */
  summaryThrough: string | null;
  /** A pending "MBTI changed" note to inject into the next chat turn, then cleared.
   * Set only on an actual MBTI change; null otherwise. */
  mbtiNotice: string | null;
}

export interface TargetMemoryRepository {
  get(targetId: string): Promise<TargetMemory | null>;
  /** Write the rolling summary; never clobbers a pending mbtiNotice. */
  save(
    targetId: string,
    memory: { summary: string | null; summaryThrough: string | null },
  ): Promise<void>;
  /** Queue a one-shot MBTI-change notice for the next chat turn. */
  setMbtiNotice(targetId: string, notice: string): Promise<void>;
  /** Clear the pending notice after it's been injected. */
  clearMbtiNotice(targetId: string): Promise<void>;
}

import type { TargetMemory, TargetMemoryRepository } from "../../domain/target-memory";

/** In-memory TargetMemoryRepository for DI-based tests and local dev. */
export class InMemoryTargetMemoryRepository implements TargetMemoryRepository {
  private readonly byTarget = new Map<string, TargetMemory>();

  get(targetId: string): Promise<TargetMemory | null> {
    const m = this.byTarget.get(targetId);
    return Promise.resolve(m ? { ...m } : null);
  }

  save(
    targetId: string,
    memory: { summary: string | null; summaryThrough: string | null },
  ): Promise<void> {
    const existing = this.byTarget.get(targetId);
    this.byTarget.set(targetId, {
      summary: memory.summary,
      summaryThrough: memory.summaryThrough,
      mbtiNotice: existing?.mbtiNotice ?? null, // preserve a pending notice
    });
    return Promise.resolve();
  }

  setMbtiNotice(targetId: string, notice: string): Promise<void> {
    const existing = this.byTarget.get(targetId);
    this.byTarget.set(targetId, {
      summary: existing?.summary ?? null,
      summaryThrough: existing?.summaryThrough ?? null,
      mbtiNotice: notice,
    });
    return Promise.resolve();
  }

  clearMbtiNotice(targetId: string): Promise<void> {
    const existing = this.byTarget.get(targetId);
    if (existing) this.byTarget.set(targetId, { ...existing, mbtiNotice: null });
    return Promise.resolve();
  }
}

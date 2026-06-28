import type { DatabaseSync } from "node:sqlite";
import type { TargetMemory, TargetMemoryRepository } from "../../domain/target-memory";

interface Row {
  summary: string | null;
  summary_through: string | null;
  mbti_notice: string | null;
}

/** SQLite-backed TargetMemoryRepository (one row per target). */
export class SqliteTargetMemoryRepository implements TargetMemoryRepository {
  constructor(private readonly db: DatabaseSync) {}

  get(targetId: string): Promise<TargetMemory | null> {
    const row = this.db
      .prepare(
        "SELECT summary, summary_through, mbti_notice FROM target_memory WHERE target_id = ?",
      )
      .get(targetId) as Row | undefined;
    return Promise.resolve(
      row
        ? { summary: row.summary, summaryThrough: row.summary_through, mbtiNotice: row.mbti_notice }
        : null,
    );
  }

  save(
    targetId: string,
    memory: { summary: string | null; summaryThrough: string | null },
  ): Promise<void> {
    // Upsert summary fields; never touch mbti_notice (preserve a pending notice).
    this.db
      .prepare(
        `INSERT INTO target_memory (target_id, summary, summary_through, mbti_notice)
         VALUES (?, ?, ?, NULL)
         ON CONFLICT(target_id) DO UPDATE SET summary = excluded.summary,
           summary_through = excluded.summary_through`,
      )
      .run(targetId, memory.summary, memory.summaryThrough);
    return Promise.resolve();
  }

  setMbtiNotice(targetId: string, notice: string): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO target_memory (target_id, summary, summary_through, mbti_notice)
         VALUES (?, NULL, NULL, ?)
         ON CONFLICT(target_id) DO UPDATE SET mbti_notice = excluded.mbti_notice`,
      )
      .run(targetId, notice);
    return Promise.resolve();
  }

  clearMbtiNotice(targetId: string): Promise<void> {
    this.db
      .prepare("UPDATE target_memory SET mbti_notice = NULL WHERE target_id = ?")
      .run(targetId);
    return Promise.resolve();
  }
}

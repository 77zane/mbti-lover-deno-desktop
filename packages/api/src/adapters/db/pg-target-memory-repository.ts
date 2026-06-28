import { eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type { TargetMemory, TargetMemoryRepository } from "../../domain/target-memory";
import { targetMemory } from "./schema";

/** Postgres adapter (Drizzle) for per-target memory — one row per target, upserted. */
export class PgTargetMemoryRepository implements TargetMemoryRepository {
  constructor(private readonly db: NodePgDatabase) {}

  async get(targetId: string): Promise<TargetMemory | null> {
    const [row] = await this.db
      .select()
      .from(targetMemory)
      .where(eq(targetMemory.targetId, targetId));
    if (!row) return null;
    return {
      summary: row.summary,
      summaryThrough: row.summaryThrough?.toISOString() ?? null,
      mbtiNotice: row.mbtiNotice,
    };
  }

  async save(
    targetId: string,
    memory: { summary: string | null; summaryThrough: string | null },
  ): Promise<void> {
    const through = memory.summaryThrough ? new Date(memory.summaryThrough) : null;
    // Sets only the summary columns → a pending mbti_notice is preserved.
    await this.db
      .insert(targetMemory)
      .values({ targetId, summary: memory.summary, summaryThrough: through, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: targetMemory.targetId,
        set: { summary: memory.summary, summaryThrough: through, updatedAt: new Date() },
      });
  }

  async setMbtiNotice(targetId: string, notice: string): Promise<void> {
    await this.db
      .insert(targetMemory)
      .values({ targetId, mbtiNotice: notice, updatedAt: new Date() })
      .onConflictDoUpdate({
        target: targetMemory.targetId,
        set: { mbtiNotice: notice, updatedAt: new Date() },
      });
  }

  async clearMbtiNotice(targetId: string): Promise<void> {
    await this.db
      .update(targetMemory)
      .set({ mbtiNotice: null })
      .where(eq(targetMemory.targetId, targetId));
  }
}

import { eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type { TargetReport, TargetReportRepository } from "../../domain/target-report";
import { targetReport } from "./schema";

/** Postgres adapter (Drizzle) for the per-target report — one row per target, upserted. */
export class PgTargetReportRepository implements TargetReportRepository {
  constructor(private readonly db: NodePgDatabase) {}

  async get(targetId: string): Promise<TargetReport | null> {
    const [row] = await this.db
      .select()
      .from(targetReport)
      .where(eq(targetReport.targetId, targetId));
    return row ? { content: row.content, createdAt: row.createdAt.toISOString() } : null;
  }

  async save(targetId: string, content: string): Promise<void> {
    await this.db
      .insert(targetReport)
      .values({ targetId, content, createdAt: new Date(), updatedAt: new Date() })
      .onConflictDoUpdate({
        target: targetReport.targetId,
        set: { content, updatedAt: new Date() }, // keep the original createdAt
      });
  }

  async remove(targetId: string): Promise<void> {
    await this.db.delete(targetReport).where(eq(targetReport.targetId, targetId));
  }
}

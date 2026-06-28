import type { DatabaseSync } from "node:sqlite";
import type { TargetReport, TargetReportRepository } from "../../domain/target-report";

interface Row {
  content: string;
  created_at: string;
}

/** SQLite-backed TargetReportRepository (one row per target). */
export class SqliteTargetReportRepository implements TargetReportRepository {
  constructor(private readonly db: DatabaseSync) {}

  get(targetId: string): Promise<TargetReport | null> {
    const row = this.db
      .prepare("SELECT content, created_at FROM target_reports WHERE target_id = ?")
      .get(targetId) as Row | undefined;
    return Promise.resolve(row ? { content: row.content, createdAt: row.created_at } : null);
  }

  save(targetId: string, content: string): Promise<void> {
    // Keep the original createdAt on overwrite (regeneration); set it the first time.
    this.db
      .prepare(
        `INSERT INTO target_reports (target_id, content, created_at) VALUES (?, ?, ?)
         ON CONFLICT(target_id) DO UPDATE SET content = excluded.content`,
      )
      .run(targetId, content, new Date().toISOString());
    return Promise.resolve();
  }

  remove(targetId: string): Promise<void> {
    this.db.prepare("DELETE FROM target_reports WHERE target_id = ?").run(targetId);
    return Promise.resolve();
  }
}

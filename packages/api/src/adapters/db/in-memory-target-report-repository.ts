import type { TargetReport, TargetReportRepository } from "../../domain/target-report";

/** In-memory TargetReportRepository for DI-based tests and local dev. */
export class InMemoryTargetReportRepository implements TargetReportRepository {
  private readonly byTarget = new Map<string, TargetReport>();

  get(targetId: string): Promise<TargetReport | null> {
    return Promise.resolve(this.byTarget.get(targetId) ?? null);
  }

  save(targetId: string, content: string): Promise<void> {
    // Keep the original createdAt on overwrite (regeneration); set it the first time.
    const createdAt = this.byTarget.get(targetId)?.createdAt ?? new Date().toISOString();
    this.byTarget.set(targetId, { content, createdAt });
    return Promise.resolve();
  }

  remove(targetId: string): Promise<void> {
    this.byTarget.delete(targetId);
    return Promise.resolve();
  }
}

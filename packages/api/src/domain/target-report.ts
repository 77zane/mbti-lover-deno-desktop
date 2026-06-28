/**
 * Per-target compatibility report — the initial 画像 snapshot, persisted so the detail
 * page can show it without re-spending tokens. One row per target, overwritten if
 * regenerated. Distinct from target-memory's rolling summary, which evolves with the
 * conversation; this report stays as the generated snapshot.
 */
export interface TargetReport {
  content: string;
  /** When it was first generated (ISO-8601). */
  createdAt: string;
}

export interface TargetReportRepository {
  get(targetId: string): Promise<TargetReport | null>;
  save(targetId: string, content: string): Promise<void>;
  /** Remove the report (no-op if absent) — used to invalidate after an MBTI change. */
  remove(targetId: string): Promise<void>;
}

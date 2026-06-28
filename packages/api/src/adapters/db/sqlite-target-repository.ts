import type { DatabaseSync } from "node:sqlite";
import type { TargetRepository } from "../../domain/target";
import type { CreateTargetInput, Mbti, Target, UpdateTargetInput } from "../../shared";

interface Row {
  id: string;
  nickname: string;
  mbti: string;
  stage: string;
  created_at: string;
}
const toTarget = (r: Row): Target => ({
  id: r.id,
  nickname: r.nickname,
  mbti: r.mbti as Mbti,
  stage: r.stage as Target["stage"],
  createdAt: r.created_at,
});

/** SQLite-backed TargetRepository. Scoped by userId, mirroring the in-memory adapter. */
export class SqliteTargetRepository implements TargetRepository {
  constructor(private readonly db: DatabaseSync) {}

  list(userId: string): Promise<Target[]> {
    const rows = this.db
      .prepare("SELECT * FROM targets WHERE user_id = ? ORDER BY created_at")
      .all(userId) as unknown as Row[];
    return Promise.resolve(rows.map(toTarget));
  }

  get(userId: string, id: string): Promise<Target | null> {
    const row = this.db
      .prepare("SELECT * FROM targets WHERE user_id = ? AND id = ?")
      .get(userId, id) as unknown as Row | undefined;
    return Promise.resolve(row ? toTarget(row) : null);
  }

  create(userId: string, input: CreateTargetInput): Promise<Target> {
    const target: Target = {
      id: crypto.randomUUID(),
      stage: "acquaintance",
      createdAt: new Date().toISOString(),
      ...input,
    };
    this.db
      .prepare(
        "INSERT INTO targets (id, user_id, nickname, mbti, stage, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      )
      .run(target.id, userId, target.nickname, target.mbti, target.stage, target.createdAt);
    return Promise.resolve(target);
  }

  async update(userId: string, id: string, input: UpdateTargetInput): Promise<Target | null> {
    const existing = await this.get(userId, id);
    if (!existing) return null;
    const next: Target = {
      ...existing,
      ...(input.nickname !== undefined ? { nickname: input.nickname } : {}),
      ...(input.mbti !== undefined ? { mbti: input.mbti } : {}),
    };
    this.db
      .prepare("UPDATE targets SET nickname = ?, mbti = ? WHERE user_id = ? AND id = ?")
      .run(next.nickname, next.mbti, userId, id);
    return next;
  }

  remove(userId: string, id: string): Promise<boolean> {
    const res = this.db
      .prepare("DELETE FROM targets WHERE user_id = ? AND id = ?")
      .run(userId, id);
    // Cascade: drop the target's messages/memory/report too.
    if (res.changes > 0) {
      this.db.prepare("DELETE FROM messages WHERE target_id = ?").run(id);
      this.db.prepare("DELETE FROM target_memory WHERE target_id = ?").run(id);
      this.db.prepare("DELETE FROM target_reports WHERE target_id = ?").run(id);
    }
    return Promise.resolve(res.changes > 0);
  }
}

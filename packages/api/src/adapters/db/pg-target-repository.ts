import { and, eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type { TargetRepository } from "../../domain/target";
import type {
  CreateTargetInput,
  Mbti,
  RelationshipStage,
  Target,
  UpdateTargetInput,
} from "../../shared";
import { targets } from "./schema";

type TargetRow = typeof targets.$inferSelect;

/** Maps a DB row to the domain Target (mbti/stage are validated at the API boundary). */
function toTarget(row: TargetRow): Target {
  return {
    id: row.id,
    nickname: row.nickname,
    mbti: row.mbti as Mbti,
    stage: row.stage as RelationshipStage,
    createdAt: row.createdAt.toISOString(),
  };
}

/**
 * Postgres adapter (Drizzle/node-postgres) — the real implementation of the
 * TargetRepository port. Scopes every query by userId.
 */
export class PgTargetRepository implements TargetRepository {
  constructor(private readonly db: NodePgDatabase) {}

  async list(userId: string): Promise<Target[]> {
    const rows = await this.db.select().from(targets).where(eq(targets.userId, userId));
    return rows.map(toTarget);
  }

  async get(userId: string, id: string): Promise<Target | null> {
    const [row] = await this.db
      .select()
      .from(targets)
      .where(and(eq(targets.userId, userId), eq(targets.id, id)));
    return row ? toTarget(row) : null;
  }

  async create(userId: string, input: CreateTargetInput): Promise<Target> {
    const [row] = await this.db
      .insert(targets)
      .values({ id: crypto.randomUUID(), userId, nickname: input.nickname, mbti: input.mbti })
      .returning();
    return toTarget(row);
  }

  async update(userId: string, id: string, input: UpdateTargetInput): Promise<Target | null> {
    const set: Partial<Pick<TargetRow, "nickname" | "mbti">> = {};
    if (input.nickname !== undefined) set.nickname = input.nickname;
    if (input.mbti !== undefined) set.mbti = input.mbti;
    if (Object.keys(set).length === 0) return this.get(userId, id); // nothing to change
    const [row] = await this.db
      .update(targets)
      .set(set)
      .where(and(eq(targets.userId, userId), eq(targets.id, id)))
      .returning();
    return row ? toTarget(row) : null;
  }

  async remove(userId: string, id: string): Promise<boolean> {
    const rows = await this.db
      .delete(targets)
      .where(and(eq(targets.userId, userId), eq(targets.id, id)))
      .returning({ id: targets.id });
    return rows.length > 0; // FK cascade clears the target's messages + memory
  }
}

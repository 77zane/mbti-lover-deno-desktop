import { eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type { UserProfileRepository } from "../../domain/user-profile";
import type { Mbti, SetUserProfileInput, UserProfile } from "../../shared";
import { userProfile } from "./schema";

/** Postgres adapter (Drizzle) for the user profile — one row per user. */
export class PgUserProfileRepository implements UserProfileRepository {
  constructor(private readonly db: NodePgDatabase) {}

  async get(userId: string): Promise<UserProfile | null> {
    const [row] = await this.db.select().from(userProfile).where(eq(userProfile.userId, userId));
    return row ? { name: row.name ?? null, mbti: row.mbti as Mbti | null } : null;
  }

  async upsert(userId: string, input: SetUserProfileInput): Promise<UserProfile> {
    const [row] = await this.db
      .insert(userProfile)
      .values({ userId, name: input.name, mbti: input.mbti })
      .onConflictDoUpdate({
        target: userProfile.userId,
        set: { name: input.name, mbti: input.mbti, updatedAt: new Date() },
      })
      .returning();
    return { name: row.name ?? null, mbti: row.mbti as Mbti | null };
  }
}

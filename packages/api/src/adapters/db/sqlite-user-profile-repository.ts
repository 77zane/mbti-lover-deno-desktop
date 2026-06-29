import type { DatabaseSync } from "node:sqlite";
import type { UserProfileRepository } from "../../domain/user-profile";
import type { Mbti, SetUserProfileInput, UserProfile } from "../../shared";

/** SQLite-backed UserProfileRepository (one row per user). */
export class SqliteUserProfileRepository implements UserProfileRepository {
  constructor(private readonly db: DatabaseSync) {}

  get(userId: string): Promise<UserProfile | null> {
    const row = this.db
      .prepare("SELECT mbti, name FROM user_profiles WHERE user_id = ?")
      .get(userId) as unknown as { mbti: string; name: string | null } | undefined;
    return Promise.resolve(row ? { name: row.name ?? null, mbti: row.mbti as Mbti } : null);
  }

  upsert(userId: string, input: SetUserProfileInput): Promise<UserProfile> {
    this.db
      .prepare(
        `INSERT INTO user_profiles (user_id, mbti, name) VALUES (?, ?, ?)
         ON CONFLICT(user_id) DO UPDATE SET mbti = excluded.mbti, name = excluded.name`,
      )
      .run(userId, input.mbti, input.name);
    return Promise.resolve({ name: input.name, mbti: input.mbti });
  }
}

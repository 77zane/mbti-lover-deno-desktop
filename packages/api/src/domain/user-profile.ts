import type { SetUserProfileInput, UserProfile } from "../shared";

/**
 * Port: persistence for the current user's app profile (their own MBTI).
 * Lives in our own table, separate from Better Auth's identity tables.
 */
export interface UserProfileRepository {
  get(userId: string): Promise<UserProfile | null>;
  upsert(userId: string, input: SetUserProfileInput): Promise<UserProfile>;
}

import type { UserProfileRepository } from "../../domain/user-profile";
import type { SetUserProfileInput, UserProfile } from "../../shared";

/** In-memory UserProfileRepository for DI-based tests and local dev. */
export class InMemoryUserProfileRepository implements UserProfileRepository {
  private readonly byUser = new Map<string, UserProfile>();

  get(userId: string): Promise<UserProfile | null> {
    return Promise.resolve(this.byUser.get(userId) ?? null);
  }

  upsert(userId: string, input: SetUserProfileInput): Promise<UserProfile> {
    const profile: UserProfile = { name: input.name, mbti: input.mbti };
    this.byUser.set(userId, profile);
    return Promise.resolve(profile);
  }
}

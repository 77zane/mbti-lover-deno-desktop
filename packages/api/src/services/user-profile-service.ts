import type { UserProfileRepository } from "../domain/user-profile";
import type { SetUserProfileInput, UserProfile } from "../shared";

/** Business logic for the user's own profile — talks only to the port. */
export class UserProfileService {
  constructor(private readonly repo: UserProfileRepository) {}

  /** Always returns a profile; an unset one reads as `{ mbti: null }`. */
  async get(userId: string): Promise<UserProfile> {
    return (await this.repo.get(userId)) ?? { name: null, mbti: null };
  }

  set(userId: string, input: SetUserProfileInput): Promise<UserProfile> {
    return this.repo.upsert(userId, input);
  }
}

import type { CreateTargetInput, Target, UpdateTargetInput } from "../shared";

/**
 * Port: the persistence boundary for targets.
 * Business logic depends on this interface, never on a concrete DB.
 * Adapters implement it. Every method is scoped by userId so one user can never
 * reach another's targets.
 */
export interface TargetRepository {
  list(userId: string): Promise<Target[]>;
  get(userId: string, id: string): Promise<Target | null>;
  create(userId: string, input: CreateTargetInput): Promise<Target>;
  /** Apply a partial edit; null if the target doesn't exist or isn't this user's. */
  update(userId: string, id: string, input: UpdateTargetInput): Promise<Target | null>;
  /** Delete (cascades to messages + memory in the DB); false if nothing was deleted. */
  remove(userId: string, id: string): Promise<boolean>;
}

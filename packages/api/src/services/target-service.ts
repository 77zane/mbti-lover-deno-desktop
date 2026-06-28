import type { TargetRepository } from "../domain/target";
import type { CreateTargetInput, Target, UpdateTargetInput } from "../shared";

/** Business logic for targets — talks only to the port, so it's trivially testable. */
export class TargetService {
  constructor(private readonly repo: TargetRepository) {}

  list(userId: string): Promise<Target[]> {
    return this.repo.list(userId);
  }

  get(userId: string, id: string): Promise<Target | null> {
    return this.repo.get(userId, id);
  }

  create(userId: string, input: CreateTargetInput): Promise<Target> {
    return this.repo.create(userId, input);
  }

  update(userId: string, id: string, input: UpdateTargetInput): Promise<Target | null> {
    return this.repo.update(userId, id, input);
  }

  remove(userId: string, id: string): Promise<boolean> {
    return this.repo.remove(userId, id);
  }
}

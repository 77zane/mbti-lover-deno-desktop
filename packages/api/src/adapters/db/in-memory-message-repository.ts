import type { MessageRepository } from "../../domain/message";
import type { Message, MessageRole } from "../../shared";

/** In-memory MessageRepository for DI-based tests and local dev. Insertion-ordered. */
export class InMemoryMessageRepository implements MessageRepository {
  private readonly items: Array<{ targetId: string; message: Message }> = [];

  listByTarget(targetId: string): Promise<Message[]> {
    return Promise.resolve(this.items.filter((i) => i.targetId === targetId).map((i) => i.message));
  }

  append(targetId: string, role: MessageRole, content: string): Promise<Message> {
    const message: Message = {
      id: crypto.randomUUID(),
      role,
      content,
      createdAt: new Date().toISOString(),
    };
    this.items.push({ targetId, message });
    return Promise.resolve(message);
  }
}

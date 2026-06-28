import type { DatabaseSync } from "node:sqlite";
import type { MessageRepository } from "../../domain/message";
import type { Message, MessageRole } from "../../shared";

interface Row {
  id: string;
  role: string;
  content: string;
  created_at: string;
}

/** SQLite-backed MessageRepository. Ordered by created_at (then rowid for ties). */
export class SqliteMessageRepository implements MessageRepository {
  constructor(private readonly db: DatabaseSync) {}

  listByTarget(targetId: string): Promise<Message[]> {
    const rows = this.db
      .prepare(
        "SELECT id, role, content, created_at FROM messages WHERE target_id = ? ORDER BY created_at, rowid",
      )
      .all(targetId) as unknown as Row[];
    return Promise.resolve(
      rows.map((r) => ({
        id: r.id,
        role: r.role as MessageRole,
        content: r.content,
        createdAt: r.created_at,
      })),
    );
  }

  append(targetId: string, role: MessageRole, content: string): Promise<Message> {
    const message: Message = {
      id: crypto.randomUUID(),
      role,
      content,
      createdAt: new Date().toISOString(),
    };
    this.db
      .prepare(
        "INSERT INTO messages (id, target_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)",
      )
      .run(message.id, targetId, role, content, message.createdAt);
    return Promise.resolve(message);
  }
}

import { asc, eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type { MessageRepository } from "../../domain/message";
import type { Message, MessageRole } from "../../shared";
import { messages } from "./schema";

type MessageRow = typeof messages.$inferSelect;

function toMessage(row: MessageRow): Message {
  return {
    id: row.id,
    role: row.role as MessageRole,
    content: row.content,
    createdAt: row.createdAt.toISOString(),
  };
}

/** Postgres adapter (Drizzle) for conversation messages, ordered chronologically. */
export class PgMessageRepository implements MessageRepository {
  constructor(private readonly db: NodePgDatabase) {}

  async listByTarget(targetId: string): Promise<Message[]> {
    const rows = await this.db
      .select()
      .from(messages)
      .where(eq(messages.targetId, targetId))
      .orderBy(asc(messages.createdAt));
    return rows.map(toMessage);
  }

  async append(targetId: string, role: MessageRole, content: string): Promise<Message> {
    const [row] = await this.db
      .insert(messages)
      .values({ id: crypto.randomUUID(), targetId, role, content })
      .returning();
    return toMessage(row);
  }
}

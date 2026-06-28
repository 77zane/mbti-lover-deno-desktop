import type { Message, MessageRole } from "../shared";

/**
 * Port: persistence for a target's conversation messages.
 * Messages hang off a target (which belongs to a user); ownership is checked in the route.
 */
export interface MessageRepository {
  listByTarget(targetId: string): Promise<Message[]>;
  append(targetId: string, role: MessageRole, content: string): Promise<Message>;
}

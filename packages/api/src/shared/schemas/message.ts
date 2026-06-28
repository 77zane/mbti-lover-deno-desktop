import { z } from "zod";

export const messageRoleSchema = z.enum(["user", "assistant"]);
export type MessageRole = z.infer<typeof messageRoleSchema>;

/** One turn in a target's conversation. */
export const messageSchema = z.object({
  id: z.string(),
  role: messageRoleSchema,
  content: z.string(),
  createdAt: z.string(), // ISO-8601
});
export type Message = z.infer<typeof messageSchema>;

/** Payload for sending a chat message (the user's question). */
export const chatMessageSchema = z.object({
  content: z.string().min(1).max(4000),
});
export type ChatMessageInput = z.infer<typeof chatMessageSchema>;

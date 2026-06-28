import { z } from "zod";
import { mbtiSchema } from "../mbti";

/** Relationship stage — kept implicit in conversation, but typed here for the profile. */
export const relationshipStageSchema = z.enum([
  "acquaintance",
  "ambiguous",
  "together",
  "archived",
]);
export type RelationshipStage = z.infer<typeof relationshipStageSchema>;

/** An attraction target the user is working on. One user has many. */
export const targetSchema = z.object({
  id: z.string(),
  nickname: z.string().min(1).max(40),
  mbti: mbtiSchema,
  stage: relationshipStageSchema.default("acquaintance"),
  createdAt: z.string(), // ISO-8601 timestamp
});
export type Target = z.infer<typeof targetSchema>;

/** Payload for creating a target (server assigns id/createdAt/stage). */
export const createTargetSchema = targetSchema.pick({ nickname: true, mbti: true });
export type CreateTargetInput = z.infer<typeof createTargetSchema>;

/** Payload for editing a target — any subset of the user-editable fields. Stage stays
 * implicit (lives in the conversation + memory), so it isn't editable here. */
export const updateTargetSchema = createTargetSchema.partial();
export type UpdateTargetInput = z.infer<typeof updateTargetSchema>;

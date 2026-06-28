import { z } from "zod";
import { mbtiSchema } from "../mbti";

/** The current user's app profile — their own MBTI (more fields may join later). */
export const userProfileSchema = z.object({
  mbti: mbtiSchema.nullable(),
});
export type UserProfile = z.infer<typeof userProfileSchema>;

/** Payload to set the user's profile (a valid MBTI is required). */
export const setUserProfileSchema = z.object({
  mbti: mbtiSchema,
});
export type SetUserProfileInput = z.infer<typeof setUserProfileSchema>;

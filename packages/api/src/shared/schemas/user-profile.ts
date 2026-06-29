import { z } from "zod";
import { mbtiSchema } from "../mbti";

/** The current user's app profile — their display name + own MBTI. */
export const userProfileSchema = z.object({
  name: z.string().nullable(),
  mbti: mbtiSchema.nullable(),
});
export type UserProfile = z.infer<typeof userProfileSchema>;

/** Payload to set the user's profile (a display name and a valid MBTI are required). */
export const setUserProfileSchema = z.object({
  name: z.string().trim().min(1, "请填写你的名字").max(20, "名字请控制在 20 个字符内"),
  mbti: mbtiSchema,
});
export type SetUserProfileInput = z.infer<typeof setUserProfileSchema>;

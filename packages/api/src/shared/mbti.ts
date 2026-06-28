import { z } from "zod";

/** The 16 MBTI types — the single source of truth shared across the whole app. */
export const MBTI_TYPES = [
  "INTJ",
  "INTP",
  "ENTJ",
  "ENTP",
  "INFJ",
  "INFP",
  "ENFJ",
  "ENFP",
  "ISTJ",
  "ISFJ",
  "ESTJ",
  "ESFJ",
  "ISTP",
  "ISFP",
  "ESTP",
  "ESFP",
] as const;

export const mbtiSchema = z.enum(MBTI_TYPES);
export type Mbti = z.infer<typeof mbtiSchema>;

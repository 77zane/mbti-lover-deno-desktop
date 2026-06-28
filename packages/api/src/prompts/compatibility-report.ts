import type { LLMMessage } from "../domain/llm";
import type { Mbti } from "../shared";
import { ANALYST_PERSONA } from "./persona";

/**
 * Build the compatibility-report prompt from both MBTIs. Pure function — easy to test
 * and to evolve (add dimensions / output structure) without touching the service.
 */
export function buildCompatibilityReportPrompt(input: {
  selfMbti: Mbti;
  targetMbti: Mbti;
  nickname: string;
}): LLMMessage[] {
  return [
    { role: "system", content: ANALYST_PERSONA },
    {
      role: "user",
      content: [
        `我的 MBTI 是 ${input.selfMbti},我心动的对象「${input.nickname}」的 MBTI 是 ${input.targetMbti}。`,
        "请生成一份匹配度报告,包含:",
        "1. 整体匹配度概述;",
        "2. 你们的契合点;",
        "3. 潜在的冲突或需要注意的地方;",
        "4. 给我的相处建议(具体、可执行)。",
      ].join("\n"),
    },
  ];
}

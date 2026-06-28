import type { LLMMessage } from "../domain/llm";
import type { Mbti, Message } from "../shared";
import { ANALYST_PERSONA } from "./persona";

/**
 * Build the companion-chat prompt: persona + both MBTIs + the conversation so far
 * (its last entry is the user's latest question). Pure function — add the evolving
 * relationship memory here in a later slice.
 */
export function buildChatAdvicePrompt(input: {
  selfMbti: Mbti;
  targetMbti: Mbti;
  nickname: string;
  /** Rolling summary of older turns (MBTI-independent relationship facts). Null until
   * the conversation has been compressed at least once. */
  summary: string | null;
  /** A one-shot MBTI-change notice to surface this turn (only set right after a change). */
  mbtiNotice?: string | null;
  /** Recent turns kept verbatim (everything after the summary watermark). */
  history: Message[];
}): LLMMessage[] {
  return [
    {
      role: "system",
      content:
        `${ANALYST_PERSONA} 用户的 MBTI 是 ${input.selfMbti},对方「${input.nickname}」的 MBTI 是 ${input.targetMbti}。` +
        (input.mbtiNotice
          ? `\n注意:${input.mbtiNotice},请按新的类型回答,并自然地向用户说明。`
          : "") +
        (input.summary ? `\n\n【较早对话摘要】\n${input.summary}` : "") +
        "\n请结合上述背景与下面的近期对话,简洁、具体、可执行地回应用户最新的问题。",
    },
    ...input.history.map((m) => ({ role: m.role, content: m.content })),
  ];
}

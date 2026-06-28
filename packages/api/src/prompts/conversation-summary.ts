import type { LLMMessage } from "../domain/llm";
import type { Mbti, Message } from "../shared";

/**
 * Build the prompt that folds older turns into the rolling summary: merge the prior
 * summary with the to-be-folded messages into one updated, concise summary. Pure.
 *
 * The current MBTI of both parties is passed in as 【当前设定】 and recorded at the top
 * of the summary, overriding any older type that appears — so an MBTI change propagates
 * into the memory on the next compaction without losing the conversation facts.
 */
export function buildConversationSummaryPrompt(input: {
  priorSummary: string | null;
  messages: Message[];
  selfMbti: Mbti;
  targetMbti: Mbti;
  nickname: string;
}): LLMMessage[] {
  const convo = input.messages
    .map((m) => `${m.role === "user" ? "用户" : "助手"}:${m.content}`)
    .join("\n");
  return [
    {
      role: "system",
      content:
        "你在维护一段恋爱咨询对话的滚动摘要。把【已有摘要】和【新增对话】合并成一份更新后的简洁摘要," +
        "保留关键事实、关系进展、用户偏好与待跟进点,去掉寒暄与冗余。" +
        "摘要开头务必用一行记录当前双方的 MBTI,以【当前设定】为准;如果【已有摘要】或对话中出现过不同的 MBTI,一律以【当前设定】覆盖。" +
        "只输出摘要正文,不要解释。",
    },
    {
      role: "user",
      content:
        `【当前设定】用户 MBTI:${input.selfMbti};对方「${input.nickname}」MBTI:${input.targetMbti}\n\n` +
        (input.priorSummary ? `【已有摘要】\n${input.priorSummary}\n\n` : "") +
        `【新增对话】\n${convo}`,
    },
  ];
}

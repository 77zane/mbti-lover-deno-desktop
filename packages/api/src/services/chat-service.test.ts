import { describe, expect, it } from "vitest";
import { InMemoryMessageRepository } from "../adapters/db/in-memory-message-repository";
import { InMemoryTargetMemoryRepository } from "../adapters/db/in-memory-target-memory-repository";
import { FakeLLM } from "../adapters/llm/fake-llm";
import type { Target } from "../shared";
import { ChatService } from "./chat-service";

const target: Target = {
  id: "t1",
  nickname: "小红",
  mbti: "ENFP",
  stage: "acquaintance",
  createdAt: new Date().toISOString(),
};

async function collect(stream: AsyncIterable<{ type: string; text: string }>) {
  let out = "";
  for await (const chunk of stream) if (chunk.type === "text") out += chunk.text;
  return out;
}

describe("ChatService", () => {
  it("on context overflow: compresses then retries, transparently to the caller", async () => {
    const messages = new InMemoryMessageRepository();
    const memory = new InMemoryTargetMemoryRepository();
    const llm = new FakeLLM("REPLY", { overflowOnce: true });
    const chat = new ChatService(messages, memory, llm);

    // Seed > RECENT_KEEP(10) turns so compaction has something to fold.
    for (let i = 0; i < 15; i++) await messages.append(target.id, "user", `老消息 ${i}`);

    const out = await collect(chat.streamReply({ target, selfMbti: "INTJ", content: "在吗?" }));

    expect(out).toBe("REPLY"); // first stream overflowed → compress → retry succeeded
    expect((await memory.get(target.id))?.summary).toBe("REPLY"); // rolling summary written
    expect((await chat.history(target.id)).at(-1)?.content).toBe("REPLY"); // assistant reply saved
  });

  it("injects a pending MBTI-change notice once, then clears it", async () => {
    const messages = new InMemoryMessageRepository();
    const memory = new InMemoryTargetMemoryRepository();
    const llm = new FakeLLM("REPLY");
    const chat = new ChatService(messages, memory, llm);

    await chat.noteMbtiChange(target.id, "对方「小红」的 MBTI 已更新为 ENTP");

    await collect(chat.streamReply({ target, selfMbti: "INTJ", content: "在吗?" }));

    // The notice reached the model this turn…
    expect(llm.lastMessages[0]?.content).toContain("ENTP");
    // …and was cleared so the next turn won't repeat it.
    expect((await memory.get(target.id))?.mbtiNotice).toBeNull();
  });
});

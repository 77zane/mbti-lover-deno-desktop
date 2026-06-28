import { describe, expect, it } from "vitest";
import { FakeLLM } from "./fake-llm";

describe("FakeLLM", () => {
  it("streams reasoning then text chunks that concatenate to the full reply", async () => {
    const llm = new FakeLLM("hello world");

    let reasoningSeen = false;
    let out = "";
    for await (const chunk of llm.stream([{ role: "user", content: "hi" }])) {
      if (chunk.type === "reasoning") reasoningSeen = true;
      else out += chunk.text;
    }

    expect(reasoningSeen).toBe(true);
    expect(out).toBe("hello world");
  });
});

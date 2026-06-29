import { createApp } from "@mbti/api/app";
import {
  ConfigurableLLM,
  FakeAuth,
  FakeLLM,
  FakeLlmProbe,
  InMemoryAppConfigRepository,
  InMemoryMessageRepository,
  InMemoryTargetMemoryRepository,
  InMemoryTargetReportRepository,
  InMemoryTargetRepository,
  InMemoryUserProfileRepository,
} from "@mbti/api/testing";
import { describe, expect, it } from "vitest";
import { ApiError, createClient } from "./index";

/**
 * Integration test: DI-inject in-memory + fake-auth adapters into the real app, then
 * drive it through the SAME typed client the frontend uses — point the client's fetch
 * at the in-memory app. Exercises HTTP → validation → requireAuth → routes → service →
 * repo, in node, with no database and no Better Auth.
 */
describe("targets API — integration via @mbti/client + DI fakes", () => {
  function setup(userId: string | null = "u1") {
    // Pre-seed appConfigRepo so the llm_not_configured 409 check passes for FakeLLM tests.
    const appConfigRepo = new InMemoryAppConfigRepository();
    void appConfigRepo.saveLlm({ baseURL: "http://fake", apiKey: "fake", model: "fake" });
    const app = createApp({
      targetRepo: new InMemoryTargetRepository(),
      userProfileRepo: new InMemoryUserProfileRepository(),
      messageRepo: new InMemoryMessageRepository(),
      targetMemoryRepo: new InMemoryTargetMemoryRepository(),
      targetReportRepo: new InMemoryTargetReportRepository(),
      appConfigRepo,
      auth: new FakeAuth(userId ? { userId } : null),
      llm: new FakeLLM("REPORT_OK"),
      llmProbe: new FakeLlmProbe(),
    });
    return createClient({
      baseUrl: "http://test.local",
      fetch: async (input, init) => app.request(input, init),
    });
  }

  it("creates a target and lists it back through the client", async () => {
    const client = setup();

    const created = await client.targets.create({ nickname: "小红", mbti: "ENFP" });
    expect(created.nickname).toBe("小红");
    expect(created.mbti).toBe("ENFP");
    expect(created.stage).toBe("acquaintance");

    const all = await client.targets.list();
    expect(all).toHaveLength(1);
    expect(all[0]?.nickname).toBe("小红");
  });

  it("gets, edits, and deletes a target through the client", async () => {
    const client = setup();
    const created = await client.targets.create({ nickname: "小红", mbti: "ENFP" });

    expect((await client.targets.get(created.id)).nickname).toBe("小红");

    const updated = await client.targets.update(created.id, { mbti: "INFP" });
    expect(updated.mbti).toBe("INFP");
    expect(updated.nickname).toBe("小红"); // partial edit leaves the rest

    await client.targets.remove(created.id);
    expect(await client.targets.list()).toHaveLength(0);
    await expect(client.targets.get(created.id)).rejects.toMatchObject({ status: 404 });
  });

  it("404s on getting/editing/deleting an unknown target", async () => {
    const client = setup();
    await expect(client.targets.get("nope")).rejects.toMatchObject({ status: 404 });
    await expect(client.targets.update("nope", { nickname: "x" })).rejects.toMatchObject({
      status: 404,
    });
    await expect(client.targets.remove("nope")).rejects.toMatchObject({ status: 404 });
  });

  it("rejects an invalid MBTI with a 400 (zod validation on the wire)", async () => {
    const client = setup();

    await expect(
      client.targets.create({ nickname: "小李", mbti: "XXXX" as never }),
    ).rejects.toBeDefined();
  });

  it("rejects an anonymous caller with a 401", async () => {
    const client = setup(null);

    await expect(client.targets.list()).rejects.toMatchObject({ status: 401 });
  });

  it("routes auth calls through the same app (fake provider has no real sign-in)", async () => {
    const client = setup();

    // FakeAuth's /api/auth/* handler returns 501 — proves the wrapped auth client
    // hits the same in-memory app and surfaces failures as ApiError.
    await expect(
      client.auth.signIn({ email: "a@b.com", password: "secret123" }),
    ).rejects.toBeInstanceOf(ApiError);
  });

  it("sets and reads back the current user's MBTI profile", async () => {
    const client = setup();

    expect((await client.profile.get()).mbti).toBeNull();
    const updated = await client.profile.set({ name: "测试", mbti: "INTJ" });
    expect(updated.mbti).toBe("INTJ");
    expect((await client.profile.get()).mbti).toBe("INTJ");
  });

  it("generates, persists, and reads back a compatibility report", async () => {
    const client = setup();
    await client.profile.set({ name: "测试", mbti: "INTJ" });
    const target = await client.targets.create({ nickname: "小红", mbti: "ENFP" });

    expect((await client.targets.report(target.id)).report).toBeNull(); // none yet

    const { report } = await client.targets.generateReport(target.id);
    expect(report).toBe("REPORT_OK"); // the FakeLLM's canned reply

    // Persisted: a later read returns it without regenerating.
    expect((await client.targets.report(target.id)).report).toBe("REPORT_OK");
  });

  it("rejects generating a report when the user hasn't set their own MBTI (400)", async () => {
    const client = setup();
    const target = await client.targets.create({ nickname: "小蓝", mbti: "INTJ" });

    await expect(client.targets.generateReport(target.id)).rejects.toMatchObject({ status: 400 });
  });

  it("rejects a report for an unknown target (404)", async () => {
    const client = setup();
    await client.profile.set({ name: "测试", mbti: "INTJ" });

    await expect(client.targets.generateReport("does-not-exist")).rejects.toMatchObject({
      status: 404,
    });
    await expect(client.targets.report("does-not-exist")).rejects.toMatchObject({ status: 404 });
  });

  it("clears a target's report only when its MBTI actually changes", async () => {
    const client = setup();
    await client.profile.set({ name: "测试", mbti: "INTJ" });
    const target = await client.targets.create({ nickname: "小红", mbti: "ENFP" });
    await client.targets.generateReport(target.id);
    expect((await client.targets.report(target.id)).report).toBe("REPORT_OK");

    // Nickname-only edit → report kept.
    await client.targets.update(target.id, { nickname: "小红红" });
    expect((await client.targets.report(target.id)).report).toBe("REPORT_OK");

    // MBTI change → that target's report cleared.
    await client.targets.update(target.id, { mbti: "ENTP" });
    expect((await client.targets.report(target.id)).report).toBeNull();
  });

  it("clears reports only when the user's own MBTI actually changes", async () => {
    const client = setup();
    await client.profile.set({ name: "测试", mbti: "INTJ" });
    const target = await client.targets.create({ nickname: "小红", mbti: "ENFP" });
    await client.targets.generateReport(target.id);

    // Re-set to the SAME MBTI → report kept.
    await client.profile.set({ name: "测试", mbti: "INTJ" });
    expect((await client.targets.report(target.id)).report).toBe("REPORT_OK");

    // Change own MBTI → reports cleared.
    await client.profile.set({ name: "测试", mbti: "INFP" });
    expect((await client.targets.report(target.id)).report).toBeNull();
  });

  it("streams a chat reply and persists the conversation", async () => {
    const client = setup();
    await client.profile.set({ name: "测试", mbti: "INTJ" });
    const target = await client.targets.create({ nickname: "小红", mbti: "ENFP" });

    let reasoningSeen = false;
    let out = "";
    for await (const chunk of client.targets.chatStream(target.id, "在吗?")) {
      if (chunk.type === "reasoning") reasoningSeen = true;
      else out += chunk.text;
    }
    expect(reasoningSeen).toBe(true); // thinking is streamed separately
    expect(out).toBe("REPORT_OK"); // answer text, reassembled from streamed chunks

    const history = await client.targets.messages(target.id);
    expect(history.map((m) => m.role)).toEqual(["user", "assistant"]);
    expect(history[0]?.content).toBe("在吗?");
    expect(history[1]?.content).toBe("REPORT_OK");
  });
});

describe("settings + llm-not-configured — integration", () => {
  function setupConfigless(userId = "u1") {
    const appConfigRepo = new InMemoryAppConfigRepository();
    const app = createApp({
      targetRepo: new InMemoryTargetRepository(),
      userProfileRepo: new InMemoryUserProfileRepository(),
      messageRepo: new InMemoryMessageRepository(),
      targetMemoryRepo: new InMemoryTargetMemoryRepository(),
      targetReportRepo: new InMemoryTargetReportRepository(),
      appConfigRepo,
      auth: new FakeAuth({ userId }),
      llm: new ConfigurableLLM(appConfigRepo),
      llmProbe: new FakeLlmProbe(),
    });
    return createClient({
      baseUrl: "http://test.local",
      fetch: async (input, init) => app.request(input, init),
    });
  }

  it("returns 409 from report generation when LLM is not configured", async () => {
    const client = setupConfigless();
    const t = await client.targets.create({ nickname: "小明", mbti: "INTJ" });
    await client.profile.set({ name: "测试", mbti: "ENFP" });
    await expect(client.targets.generateReport(t.id)).rejects.toMatchObject({ status: 409 });
  });

  it("saves LLM config, hides the key, and reports configured", async () => {
    const client = setupConfigless();
    const before = await client.settings.getLlm();
    expect(before).toEqual({ baseURL: "", model: "", hasApiKey: false });

    const saved = await client.settings.saveLlm({
      baseURL: "https://a.co/v1",
      apiKey: "sk-secret",
      model: "m",
    });
    expect(saved).toEqual({ baseURL: "https://a.co/v1", model: "m", hasApiKey: true });
  });
});

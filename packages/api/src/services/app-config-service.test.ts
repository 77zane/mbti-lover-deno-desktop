import { describe, expect, it } from "vitest";
import { InMemoryAppConfigRepository } from "../adapters/db/in-memory-app-config-repository";
import { FakeLlmProbe } from "../adapters/llm/fake-llm-probe";
import { MissingApiKeyError } from "../domain/app-config";
import { AppConfigService } from "./app-config-service";

const full = { baseURL: "https://a.co/v1", apiKey: "k", model: "m" };

describe("AppConfigService", () => {
  it("getLlmPublic hides the apiKey and reports configured", async () => {
    const repo = new InMemoryAppConfigRepository();
    const svc = new AppConfigService(repo, new FakeLlmProbe());
    expect(await svc.getLlmPublic()).toEqual({ baseURL: "", model: "", hasApiKey: false });
    await svc.saveLlm(full);
    expect(await svc.getLlmPublic()).toEqual({
      baseURL: "https://a.co/v1",
      model: "m",
      hasApiKey: true,
    });
  });

  it("keeps the stored apiKey when save input omits it", async () => {
    const repo = new InMemoryAppConfigRepository();
    const svc = new AppConfigService(repo, new FakeLlmProbe());
    await svc.saveLlm(full);
    await svc.saveLlm({ baseURL: "https://b.co/v1", model: "m2" }); // no apiKey
    expect(await svc.getLlm()).toEqual({ baseURL: "https://b.co/v1", apiKey: "k", model: "m2" });
  });

  it("throws MissingApiKeyError when no apiKey is given and none stored", async () => {
    const svc = new AppConfigService(new InMemoryAppConfigRepository(), new FakeLlmProbe());
    await expect(svc.saveLlm({ baseURL: "https://a.co/v1", model: "m" })).rejects.toBeInstanceOf(
      MissingApiKeyError,
    );
  });

  it("testLlm delegates to the probe with the resolved config", async () => {
    const svc = new AppConfigService(
      new InMemoryAppConfigRepository(),
      new FakeLlmProbe({ ok: false, error: "bad key" }),
    );
    expect(await svc.testLlm(full)).toEqual({ ok: false, error: "bad key" });
  });
});

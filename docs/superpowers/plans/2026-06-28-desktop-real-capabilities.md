# 桌面端接真实能力 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把桌面端从"全 fake、重启丢数据"升级为真实可用的本地单用户 App：SQLite 持久化 + 运行时可配置的真实 LLM + 设置页。

**Architecture:** 全程走 ports & adapters。新增「应用配置」端口（存 LLM 配置）与 `ConfigurableLLM` 包装器（每次调用读当前配置、变更即重建内部 client、未配置则抛 `LLMNotConfiguredError`）；新增一组 `node:sqlite` 仓储适配器替换内存实现。`createApp` 的 DI 缝隙照旧——只是 `AppDeps` 多两个字段。前端加设置页与顶栏入口，沿用现有 shadcn/ui 与分层。

**Tech Stack:** TypeScript、Hono、Zod v4、`node:sqlite`（Node 24 / Deno 内置）、Deno Desktop、React + Vite、Vitest、`@testing-library/react`。

## Global Constraints

- **依据 spec**：`docs/superpowers/specs/2026-06-28-desktop-real-capabilities-design.md`。
- **架构边界**（dependency-cruiser，CI 阻断）：`domain/` 不依赖外；`services/` 不导入 `adapters/`/`routes/`；`adapters/` 不导入 `services/`/`routes/`；`routes/` 不导入 `adapters/`（service 经 context 注入）。
- **无 barrel re-export**（Biome `noReExportAll` 报错）；包的 `src/index.ts` 公共入口除外。
- **类型/契约** 放 `packages/api/src/shared/`，经 `@mbti/api/shared` 导出，供 `client` 消费。
- **apiKey 绝不经 `GET` 回传明文**；`GET /settings/llm` 只回 `hasApiKey: boolean`。
- **认证不动**：`FakeAuth` 固定本地用户，登录页作死路由保留。
- **Git 现状**：当前目录**不是 git 仓库**。下面每个 Task 末尾的 `git commit` 步骤：若已 `git init` 则照常提交；若仍未初始化，将该步视为"完成一个可测试切片"的检查点（可跳过提交，但仍须确认对应 gate 通过）。
- **每个 Task 收尾**跑该包的 typecheck：`pnpm --filter @mbti/api typecheck` / `@mbti/client` / `@mbti/web`。全部完成后跑整套 Harness（见最后）。

---

### Task 1: 共享层 — LLM 配置 schema 与类型

**Files:**
- Create: `packages/api/src/shared/schemas/app-config.ts`
- Modify: `packages/api/src/shared/index.ts`
- Test: `packages/api/src/shared/schemas/app-config.test.ts`

**Interfaces:**
- Produces:
  - `llmConfigSchema` / `type LlmConfig = { baseURL: string; apiKey: string; model: string }`
  - `saveLlmConfigSchema` / `type SaveLlmConfigInput = { baseURL: string; apiKey?: string; model: string }`
  - `llmConfigPublicSchema` / `type LlmConfigPublic = { baseURL: string; model: string; hasApiKey: boolean }`

- [ ] **Step 1: 写失败测试**

`packages/api/src/shared/schemas/app-config.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { llmConfigSchema, saveLlmConfigSchema } from "./app-config";

describe("app-config schemas", () => {
  it("accepts a full valid LLM config", () => {
    const r = llmConfigSchema.safeParse({
      baseURL: "https://api.example.com/v1",
      apiKey: "sk-123",
      model: "gpt-x",
    });
    expect(r.success).toBe(true);
  });

  it("rejects a non-URL baseURL", () => {
    const r = llmConfigSchema.safeParse({ baseURL: "not-a-url", apiKey: "k", model: "m" });
    expect(r.success).toBe(false);
  });

  it("allows save input with an omitted apiKey (keep existing)", () => {
    const r = saveLlmConfigSchema.safeParse({ baseURL: "https://a.co/v1", model: "m" });
    expect(r.success).toBe(true);
  });
});
```

- [ ] **Step 2: 跑测试确认失败**

Run: `pnpm --filter @mbti/api exec vitest run src/shared/schemas/app-config.test.ts`
Expected: FAIL — 找不到 `./app-config`。

- [ ] **Step 3: 写实现**

`packages/api/src/shared/schemas/app-config.ts`:
```ts
import { z } from "zod";

/** Full LLM connection config (stored). */
export const llmConfigSchema = z.object({
  baseURL: z.string().url(),
  apiKey: z.string().min(1),
  model: z.string().min(1),
});
export type LlmConfig = z.infer<typeof llmConfigSchema>;

/** Save input: apiKey optional — empty means "keep the stored key". */
export const saveLlmConfigSchema = z.object({
  baseURL: z.string().url(),
  apiKey: z.string().optional(),
  model: z.string().min(1),
});
export type SaveLlmConfigInput = z.infer<typeof saveLlmConfigSchema>;

/** What GET returns — never the apiKey itself. */
export const llmConfigPublicSchema = z.object({
  baseURL: z.string(),
  model: z.string(),
  hasApiKey: z.boolean(),
});
export type LlmConfigPublic = z.infer<typeof llmConfigPublicSchema>;
```

在 `packages/api/src/shared/index.ts` 末尾追加：
```ts
export {
  type LlmConfig,
  llmConfigSchema,
  type LlmConfigPublic,
  llmConfigPublicSchema,
  type SaveLlmConfigInput,
  saveLlmConfigSchema,
} from "./schemas/app-config";
```

- [ ] **Step 4: 跑测试确认通过**

Run: `pnpm --filter @mbti/api exec vitest run src/shared/schemas/app-config.test.ts`
Expected: PASS（3 个用例）。

- [ ] **Step 5: 提交**

```bash
git add packages/api/src/shared/schemas/app-config.ts packages/api/src/shared/schemas/app-config.test.ts packages/api/src/shared/index.ts
git commit -m "feat(api): add LLM app-config schemas to shared"
```

---

### Task 2: domain 端口与错误 + 内存配置适配器

**Files:**
- Create: `packages/api/src/domain/app-config.ts`
- Modify: `packages/api/src/domain/llm.ts`
- Create: `packages/api/src/adapters/db/in-memory-app-config-repository.ts`
- Test: `packages/api/src/adapters/db/in-memory-app-config-repository.test.ts`

**Interfaces:**
- Consumes: `LlmConfig`（Task 1）
- Produces:
  - `interface AppConfigRepository { getLlm(): Promise<LlmConfig | null>; saveLlm(cfg: LlmConfig): Promise<void> }`
  - `class MissingApiKeyError extends Error`（domain/app-config.ts）
  - `class LLMNotConfiguredError extends Error`、`interface LlmProbe { probe(config: LlmConfig): Promise<{ ok: boolean; error?: string }> }`（domain/llm.ts）
  - `class InMemoryAppConfigRepository implements AppConfigRepository`

- [ ] **Step 1: 写失败测试**

`packages/api/src/adapters/db/in-memory-app-config-repository.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { InMemoryAppConfigRepository } from "./in-memory-app-config-repository";

describe("InMemoryAppConfigRepository", () => {
  it("returns null before anything is saved", async () => {
    const repo = new InMemoryAppConfigRepository();
    expect(await repo.getLlm()).toBeNull();
  });

  it("persists and returns a copy of the saved config", async () => {
    const repo = new InMemoryAppConfigRepository();
    await repo.saveLlm({ baseURL: "https://a.co/v1", apiKey: "k", model: "m" });
    const got = await repo.getLlm();
    expect(got).toEqual({ baseURL: "https://a.co/v1", apiKey: "k", model: "m" });
  });
});
```

- [ ] **Step 2: 跑测试确认失败**

Run: `pnpm --filter @mbti/api exec vitest run src/adapters/db/in-memory-app-config-repository.test.ts`
Expected: FAIL — 找不到模块。

- [ ] **Step 3: 写实现**

`packages/api/src/domain/app-config.ts`:
```ts
import type { LlmConfig } from "../shared";

/**
 * Port: persistence for global app configuration (currently just the LLM connection).
 * One row total — this is a single-user desktop app.
 */
export interface AppConfigRepository {
  getLlm(): Promise<LlmConfig | null>;
  saveLlm(cfg: LlmConfig): Promise<void>;
}

/** Thrown when a save/test is attempted with no apiKey and none stored to fall back on. */
export class MissingApiKeyError extends Error {
  constructor(message = "apiKey is required") {
    super(message);
    this.name = "MissingApiKeyError";
  }
}
```

在 `packages/api/src/domain/llm.ts` 顶部加 import，并在文件末尾追加错误与端口：
```ts
import type { LlmConfig } from "../shared";
```
```ts
/** Thrown when an LLM call is made but no provider is configured yet. */
export class LLMNotConfiguredError extends Error {
  constructor(message = "LLM is not configured") {
    super(message);
    this.name = "LLMNotConfiguredError";
  }
}

/**
 * Port: validate an arbitrary (possibly unsaved) LLM config by making a minimal call.
 * Lets the settings "test connection" probe values without persisting them first.
 */
export interface LlmProbe {
  probe(config: LlmConfig): Promise<{ ok: boolean; error?: string }>;
}
```

`packages/api/src/adapters/db/in-memory-app-config-repository.ts`:
```ts
import type { AppConfigRepository } from "../../domain/app-config";
import type { LlmConfig } from "../../shared";

/** In-memory AppConfigRepository for DI-based tests and local dev. */
export class InMemoryAppConfigRepository implements AppConfigRepository {
  private llm: LlmConfig | null = null;

  getLlm(): Promise<LlmConfig | null> {
    return Promise.resolve(this.llm ? { ...this.llm } : null);
  }

  saveLlm(cfg: LlmConfig): Promise<void> {
    this.llm = { ...cfg };
    return Promise.resolve();
  }
}
```

- [ ] **Step 4: 跑测试确认通过**

Run: `pnpm --filter @mbti/api exec vitest run src/adapters/db/in-memory-app-config-repository.test.ts`
Expected: PASS（2 个用例）。

- [ ] **Step 5: 提交**

```bash
git add packages/api/src/domain/app-config.ts packages/api/src/domain/llm.ts packages/api/src/adapters/db/in-memory-app-config-repository.ts packages/api/src/adapters/db/in-memory-app-config-repository.test.ts
git commit -m "feat(api): add app-config port, LLM errors/probe port, in-memory config repo"
```

---

### Task 3: `ConfigurableLLM` + 真实/Fake Probe

**Files:**
- Create: `packages/api/src/adapters/llm/configurable-llm.ts`
- Create: `packages/api/src/adapters/llm/openai-llm-probe.ts`
- Create: `packages/api/src/adapters/llm/fake-llm-probe.ts`
- Test: `packages/api/src/adapters/llm/configurable-llm.test.ts`

**Interfaces:**
- Consumes: `AppConfigRepository`（Task 2）、`LLMNotConfiguredError`/`LlmProbe`（Task 2）、`OpenAICompatibleLLM`（已存在）、`LLMPort`（已存在）
- Produces:
  - `class ConfigurableLLM implements LLMPort`（构造 `(config: AppConfigRepository)`）
  - `class OpenAiLlmProbe implements LlmProbe`
  - `class FakeLlmProbe implements LlmProbe`（构造 `(result?: { ok: boolean; error?: string })`）

- [ ] **Step 1: 写失败测试**

`packages/api/src/adapters/llm/configurable-llm.test.ts`:
```ts
import { describe, expect, it } from "vitest";
import { InMemoryAppConfigRepository } from "../db/in-memory-app-config-repository";
import { LLMNotConfiguredError } from "../../domain/llm";
import { ConfigurableLLM } from "./configurable-llm";

describe("ConfigurableLLM", () => {
  it("throws LLMNotConfiguredError when no config is saved (complete)", async () => {
    const llm = new ConfigurableLLM(new InMemoryAppConfigRepository());
    await expect(llm.complete([{ role: "user", content: "hi" }])).rejects.toBeInstanceOf(
      LLMNotConfiguredError,
    );
  });

  it("throws LLMNotConfiguredError when no config is saved (stream)", async () => {
    const llm = new ConfigurableLLM(new InMemoryAppConfigRepository());
    await expect(async () => {
      for await (const _ of llm.stream([{ role: "user", content: "hi" }])) {
        // unreachable
      }
    }).rejects.toBeInstanceOf(LLMNotConfiguredError);
  });
});
```

- [ ] **Step 2: 跑测试确认失败**

Run: `pnpm --filter @mbti/api exec vitest run src/adapters/llm/configurable-llm.test.ts`
Expected: FAIL — 找不到 `./configurable-llm`。

- [ ] **Step 3: 写实现**

`packages/api/src/adapters/llm/configurable-llm.ts`:
```ts
import type { AppConfigRepository } from "../../domain/app-config";
import {
  type LLMMessage,
  LLMNotConfiguredError,
  type LLMPort,
  type LLMStreamChunk,
} from "../../domain/llm";
import { OpenAICompatibleLLM } from "./openai-compatible-llm";

/**
 * LLMPort that reads its provider config at call time from an AppConfigRepository.
 * Caches the underlying OpenAI-compatible client and rebuilds it only when the
 * (baseURL, apiKey, model) triple changes — so saving new settings takes effect on the
 * next call with no restart. Throws LLMNotConfiguredError when nothing is configured.
 */
export class ConfigurableLLM implements LLMPort {
  private cached: { key: string; llm: OpenAICompatibleLLM } | null = null;

  constructor(private readonly config: AppConfigRepository) {}

  private async resolve(): Promise<OpenAICompatibleLLM> {
    const cfg = await this.config.getLlm();
    if (!cfg) throw new LLMNotConfiguredError();
    const key = `${cfg.baseURL} ${cfg.apiKey} ${cfg.model}`;
    if (!this.cached || this.cached.key !== key) {
      this.cached = { key, llm: new OpenAICompatibleLLM(cfg) };
    }
    return this.cached.llm;
  }

  async complete(messages: LLMMessage[]): Promise<string> {
    return (await this.resolve()).complete(messages);
  }

  async *stream(messages: LLMMessage[], signal?: AbortSignal): AsyncIterable<LLMStreamChunk> {
    const llm = await this.resolve();
    yield* llm.stream(messages, signal);
  }
}
```

`packages/api/src/adapters/llm/openai-llm-probe.ts`:
```ts
import type { LlmProbe } from "../../domain/llm";
import type { LlmConfig } from "../../shared";
import { OpenAICompatibleLLM } from "./openai-compatible-llm";

/** Real probe: build a one-off client and make a tiny completion to verify the config. */
export class OpenAiLlmProbe implements LlmProbe {
  async probe(config: LlmConfig): Promise<{ ok: boolean; error?: string }> {
    try {
      await new OpenAICompatibleLLM(config).complete([{ role: "user", content: "ping" }]);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: (err as Error)?.message?.slice(0, 300) ?? "unknown error" };
    }
  }
}
```

`packages/api/src/adapters/llm/fake-llm-probe.ts`:
```ts
import type { LlmProbe } from "../../domain/llm";
import type { LlmConfig } from "../../shared";

/** Fake probe for tests — returns a preset result without any network call. */
export class FakeLlmProbe implements LlmProbe {
  constructor(private readonly result: { ok: boolean; error?: string } = { ok: true }) {}
  probe(_config: LlmConfig): Promise<{ ok: boolean; error?: string }> {
    return Promise.resolve(this.result);
  }
}
```

- [ ] **Step 4: 跑测试确认通过**

Run: `pnpm --filter @mbti/api exec vitest run src/adapters/llm/configurable-llm.test.ts`
Expected: PASS（2 个用例）。

- [ ] **Step 5: 提交**

```bash
git add packages/api/src/adapters/llm/configurable-llm.ts packages/api/src/adapters/llm/openai-llm-probe.ts packages/api/src/adapters/llm/fake-llm-probe.ts packages/api/src/adapters/llm/configurable-llm.test.ts
git commit -m "feat(api): add ConfigurableLLM + OpenAI/Fake LLM probes"
```

---

### Task 4: `AppConfigService`

**Files:**
- Create: `packages/api/src/services/app-config-service.ts`
- Test: `packages/api/src/services/app-config-service.test.ts`

**Interfaces:**
- Consumes: `AppConfigRepository`、`MissingApiKeyError`（Task 2）、`LlmProbe`（Task 2）、`LlmConfig`/`LlmConfigPublic`/`SaveLlmConfigInput`（Task 1）、`FakeLlmProbe`（Task 3）
- Produces: `class AppConfigService` with:
  - `getLlm(): Promise<LlmConfig | null>`
  - `getLlmPublic(): Promise<LlmConfigPublic>`
  - `saveLlm(input: SaveLlmConfigInput): Promise<void>`（apiKey 空则沿用旧 key，无旧 key 则抛 `MissingApiKeyError`）
  - `testLlm(input: SaveLlmConfigInput): Promise<{ ok: boolean; error?: string }>`

- [ ] **Step 1: 写失败测试**

`packages/api/src/services/app-config-service.test.ts`:
```ts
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
```

- [ ] **Step 2: 跑测试确认失败**

Run: `pnpm --filter @mbti/api exec vitest run src/services/app-config-service.test.ts`
Expected: FAIL — 找不到 `./app-config-service`。

- [ ] **Step 3: 写实现**

`packages/api/src/services/app-config-service.ts`:
```ts
import { type AppConfigRepository, MissingApiKeyError } from "../domain/app-config";
import type { LlmProbe } from "../domain/llm";
import type { LlmConfig, LlmConfigPublic, SaveLlmConfigInput } from "../shared";

/**
 * Business logic for app configuration. Resolves the effective apiKey (empty input
 * keeps the stored key), exposes a public view that never leaks the key, and probes
 * arbitrary config for the settings "test connection".
 */
export class AppConfigService {
  constructor(
    private readonly repo: AppConfigRepository,
    private readonly probe: LlmProbe,
  ) {}

  getLlm(): Promise<LlmConfig | null> {
    return this.repo.getLlm();
  }

  async getLlmPublic(): Promise<LlmConfigPublic> {
    const cfg = await this.repo.getLlm();
    return { baseURL: cfg?.baseURL ?? "", model: cfg?.model ?? "", hasApiKey: !!cfg };
  }

  async saveLlm(input: SaveLlmConfigInput): Promise<void> {
    await this.repo.saveLlm(await this.resolve(input));
  }

  testLlm(input: SaveLlmConfigInput): Promise<{ ok: boolean; error?: string }> {
    return this.resolve(input).then((cfg) => this.probe.probe(cfg));
  }

  /** apiKey empty → fall back to the stored key; none stored → MissingApiKeyError. */
  private async resolve(input: SaveLlmConfigInput): Promise<LlmConfig> {
    const apiKey = input.apiKey?.trim();
    if (apiKey) return { baseURL: input.baseURL, apiKey, model: input.model };
    const existing = await this.repo.getLlm();
    if (!existing) throw new MissingApiKeyError();
    return { baseURL: input.baseURL, apiKey: existing.apiKey, model: input.model };
  }
}
```

- [ ] **Step 4: 跑测试确认通过**

Run: `pnpm --filter @mbti/api exec vitest run src/services/app-config-service.test.ts`
Expected: PASS（4 个用例）。

- [ ] **Step 5: 提交**

```bash
git add packages/api/src/services/app-config-service.ts packages/api/src/services/app-config-service.test.ts
git commit -m "feat(api): add AppConfigService"
```

---

### Task 5: 接入 createApp — AppDeps / context / 设置路由 / 报告&聊天 409 / 更新所有调用点

**Files:**
- Modify: `packages/api/src/app.ts`
- Modify: `packages/api/src/routes/env.ts`
- Create: `packages/api/src/routes/settings.ts`
- Modify: `packages/api/src/routes/targets.ts:59-68`（report POST）与 `:76-90`（chat POST 起始）
- Modify: `packages/api/src/testing.ts`（导出新 fake）
- Modify: `packages/api/src/index.ts`（两个分支 + buildLLM 调整）
- Modify: `packages/client/src/integration.test.ts:22-35`（setup 补字段）
- Modify: `packages/api/src/auth.infra.test.ts`、`packages/api/src/llm.infra.test.ts`（createApp 调用补字段）

**Interfaces:**
- Consumes: `AppConfigService`（Task 4）、`AppConfigRepository`（Task 2）、`LlmProbe`（Task 2）、`InMemoryAppConfigRepository`（Task 2）、`FakeLlmProbe`（Task 3）、`saveLlmConfigSchema`（Task 1）、`MissingApiKeyError`（Task 2）
- Produces:
  - `AppDeps` 新增 `appConfigRepo: AppConfigRepository; llmProbe: LlmProbe`
  - context 新增 `appConfigService: AppConfigService`
  - 路由 `GET/PUT /api/settings/llm`、`POST /api/settings/llm/test`
  - report POST / chat POST 未配置 LLM 时返回 `409 { error: "llm_not_configured" }`

- [ ] **Step 1: 写失败测试（先在集成测试里加期望，驱动改动）**

在 `packages/client/src/integration.test.ts` 末尾、最后一个 `});`（describe 结束）之前插入一个新 describe（先让它编译失败/运行失败，驱动后续实现）：
```ts
describe("settings + llm-not-configured — integration", () => {
  // setup2 mirrors setup() but lets us inspect config behavior; defined inline so this
  // task is self-contained. Real wiring is added in the implementation steps below.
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

  it("returns 409 from report generation when LLM is not configured", async () => {
    const client = setupConfigless();
    const t = await client.targets.create({ nickname: "小明", mbti: "INTJ" });
    await client.profile.set({ mbti: "ENFP" });
    await expect(client.targets.generateReport(t.id)).rejects.toMatchObject({ status: 409 });
  });
});
```
并在文件顶部 import 区下方添加一个不配置 LLM 的 setup 助手（紧跟现有 `setup` 函数之后）：
```ts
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
```
并把这些新依赖加进顶部 import：
```ts
import {
  ConfigurableLLM,
  FakeLlmProbe,
  InMemoryAppConfigRepository,
} from "@mbti/api/testing";
```

- [ ] **Step 2: 跑测试确认失败**

Run: `pnpm --filter @mbti/client exec vitest run src/integration.test.ts`
Expected: FAIL — `@mbti/api/testing` 未导出这些、`client.settings` 不存在、`AppDeps` 缺字段。

- [ ] **Step 3: 实现 —— a) testing.ts 导出**

在 `packages/api/src/testing.ts` 追加：
```ts
export { InMemoryAppConfigRepository } from "./adapters/db/in-memory-app-config-repository";
export { ConfigurableLLM } from "./adapters/llm/configurable-llm";
export { FakeLlmProbe } from "./adapters/llm/fake-llm-probe";
```

- [ ] **Step 4: 实现 —— b) env.ts context 类型**

`packages/api/src/routes/env.ts`：加 import 与 Variable
```ts
import type { AppConfigService } from "../services/app-config-service";
```
在 `Variables` 内加一行：
```ts
    appConfigService: AppConfigService;
```

- [ ] **Step 5: 实现 —— c) app.ts 装配**

`packages/api/src/app.ts`：
- 顶部加 import：
```ts
import type { AppConfigRepository } from "./domain/app-config";
import type { LlmProbe } from "./domain/llm";
import { AppConfigService } from "./services/app-config-service";
import { settingsRoutes } from "./routes/settings";
```
- `AppDeps` 接口加两字段：
```ts
  appConfigRepo: AppConfigRepository;
  llmProbe: LlmProbe;
```
- 中间件里加一行 service 注入（与其它 `c.set` 并列）：
```ts
    c.set("appConfigService", new AppConfigService(deps.appConfigRepo, deps.llmProbe));
```
- 路由链尾部加 settings：
```ts
  return app
    .route("/api/targets", targetRoutes)
    .route("/api/profile", profileRoutes)
    .route("/api/settings", settingsRoutes);
```

- [ ] **Step 6: 实现 —— d) settings 路由**

`packages/api/src/routes/settings.ts`:
```ts
import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { MissingApiKeyError } from "../domain/app-config";
import { saveLlmConfigSchema } from "../shared";
import type { AppEnv } from "./env";

/** Thin HTTP layer for app settings (LLM config). Reads appConfigService from context. */
export const settingsRoutes = new Hono<AppEnv>()
  .get("/llm", async (c) => {
    if (!c.var.user) return c.json({ error: "unauthorized" }, 401);
    return c.json(await c.var.appConfigService.getLlmPublic());
  })
  .put("/llm", zValidator("json", saveLlmConfigSchema), async (c) => {
    if (!c.var.user) return c.json({ error: "unauthorized" }, 401);
    try {
      await c.var.appConfigService.saveLlm(c.req.valid("json"));
    } catch (err) {
      if (err instanceof MissingApiKeyError) return c.json({ error: "api_key_required" }, 400);
      throw err;
    }
    return c.json(await c.var.appConfigService.getLlmPublic());
  })
  .post("/llm/test", zValidator("json", saveLlmConfigSchema), async (c) => {
    if (!c.var.user) return c.json({ error: "unauthorized" }, 401);
    try {
      return c.json(await c.var.appConfigService.testLlm(c.req.valid("json")));
    } catch (err) {
      if (err instanceof MissingApiKeyError) return c.json({ error: "api_key_required" }, 400);
      throw err;
    }
  });
```

- [ ] **Step 7: 实现 —— e) report/chat 路由 409 前置检查**

`packages/api/src/routes/targets.ts`，report POST 内、`const profile = ...` 之后、`reportService.generate` 之前加：
```ts
    if (!(await c.var.appConfigService.getLlm())) return c.json({ error: "llm_not_configured" }, 409);
```
chat POST 内、`const profile = ...` 之后、构造 SSE 之前加同样一行：
```ts
    if (!(await c.var.appConfigService.getLlm())) return c.json({ error: "llm_not_configured" }, 409);
```

- [ ] **Step 8: 实现 —— f) 更新生产装配 index.ts**

`packages/api/src/index.ts`：
- 顶部加 import：
```ts
import { InMemoryAppConfigRepository } from "./adapters/db/in-memory-app-config-repository";
import { ConfigurableLLM } from "./adapters/llm/configurable-llm";
import { OpenAiLlmProbe } from "./adapters/llm/openai-llm-probe";
import type { AppConfigRepository } from "./domain/app-config";
```
- 在 `buildDeps()` 内，函数最前面构造共享配置仓储与 llm（env 有配置则预填）：
```ts
  const appConfigRepo: AppConfigRepository = new InMemoryAppConfigRepository();
  const { LLM_BASE_URL, LLM_API_KEY, LLM_MODEL } = process.env;
  if (LLM_BASE_URL && LLM_API_KEY && LLM_MODEL) {
    void appConfigRepo.saveLlm({ baseURL: LLM_BASE_URL, apiKey: LLM_API_KEY, model: LLM_MODEL });
  }
  const llm = new ConfigurableLLM(appConfigRepo);
  const llmProbe = new OpenAiLlmProbe();
```
- 两个 `return { ... }` 里：把 `llm: buildLLM(),` 改为 `llm,`，并加 `appConfigRepo,` 与 `llmProbe,`。
- 删除现在未使用的 `buildLLM` 函数及其 `FakeLLM`/`OpenAICompatibleLLM`/`LLMPort` import（knip 会因未用报错）。

- [ ] **Step 9: 实现 —— g) 修复 infra 测试调用点**

在 `packages/api/src/auth.infra.test.ts` 与 `packages/api/src/llm.infra.test.ts` 中，找到 `createApp({ ... })` 调用，按 §setupConfigless 同样补上 `appConfigRepo`、`llmProbe`、并把 `llm` 改为 `new ConfigurableLLM(appConfigRepo)`（`llm.infra.test.ts` 若要测真实 LLM 则先 `await appConfigRepo.saveLlm({...from env})`）。从 `@mbti/api/...` 相应 import `InMemoryAppConfigRepository` / `ConfigurableLLM` / `OpenAiLlmProbe`（真实探活）或 `FakeLlmProbe`。
> 具体行号随文件而定；编译器会精确指出缺失字段的 `createApp` 调用处。

- [ ] **Step 10: 跑测试确认通过**

Run: `pnpm --filter @mbti/api exec vitest run` 然后 `pnpm --filter @mbti/client exec vitest run src/integration.test.ts`
Expected: PASS（含新加的 settings/409 用例）。
Run: `pnpm --filter @mbti/api typecheck` 与 `pnpm --filter @mbti/api dep-check`
Expected: 通过（无跨层非法 import）。

- [ ] **Step 11: 提交**

```bash
git add packages/api/src packages/client/src/integration.test.ts
git commit -m "feat(api): wire app-config service, settings routes, llm_not_configured 409"
```

---

### Task 6: client SDK — settings 方法

**Files:**
- Modify: `packages/client/src/index.ts`（在返回对象中加 `settings`）
- Test: 复用 Task 5 中 `integration.test.ts` 的 settings 用例（已覆盖 getLlm/saveLlm）

**Interfaces:**
- Consumes: 服务端 settings 路由（Task 5）、`SaveLlmConfigInput`（`@mbti/api/shared`）
- Produces: `client.settings.getLlm()`、`client.settings.saveLlm(input)`、`client.settings.testLlm(input)`

- [ ] **Step 1: 确认 Task 5 的 settings 测试此刻仍因缺 `client.settings` 而失败**

Run: `pnpm --filter @mbti/client exec vitest run src/integration.test.ts -t "settings"`
Expected: FAIL — `client.settings` is undefined（若 Task 5 已让其通过，说明本 task 实际已并入 Task5；否则继续）。
> 说明：Task 5 的实现步骤未改 client SDK，故 settings 用例此刻应失败；本 task 补齐 SDK 使其通过。

- [ ] **Step 2: 写实现**

`packages/client/src/index.ts`：
- 顶部类型 import 增加 `SaveLlmConfigInput`：
```ts
import type {
  CreateTargetInput,
  SaveLlmConfigInput,
  SetUserProfileInput,
  UpdateTargetInput,
} from "@mbti/api/shared";
```
- 在返回对象里、`profile: { ... },` 之后加：
```ts
    settings: {
      async getLlm() {
        const res = await client.api.settings.llm.$get();
        if (!res.ok) throw new ApiError(res.status);
        return res.json();
      },
      async saveLlm(input: SaveLlmConfigInput) {
        const res = await client.api.settings.llm.$put({ json: input });
        if (!res.ok) throw new ApiError(res.status);
        return res.json();
      },
      async testLlm(input: SaveLlmConfigInput) {
        const res = await client.api.settings.llm.test.$post({ json: input });
        if (!res.ok) throw new ApiError(res.status);
        return res.json();
      },
    },
```

- [ ] **Step 3: 跑测试确认通过**

Run: `pnpm --filter @mbti/client exec vitest run src/integration.test.ts`
Expected: PASS（settings + 409 用例全绿）。
Run: `pnpm --filter @mbti/client typecheck`
Expected: 通过（`hc<AppType>` 类型已包含 settings 路由）。

- [ ] **Step 4: 提交**

```bash
git add packages/client/src/index.ts
git commit -m "feat(client): add settings.getLlm/saveLlm/testLlm SDK methods"
```

---

### Task 7: SQLite —— 建库助手 + 配置仓储

**Files:**
- Create: `packages/api/src/adapters/db/sqlite.ts`（打开 + `ensureSchema`）
- Create: `packages/api/src/adapters/db/sqlite-app-config-repository.ts`
- Create: `packages/api/src/adapters/db/node-sqlite.d.ts`（仅当 typecheck 报 `node:sqlite` 无类型时）
- Test: `packages/api/src/adapters/db/sqlite-app-config-repository.test.ts`

**Interfaces:**
- Consumes: `node:sqlite` 的 `DatabaseSync`、`AppConfigRepository`（Task 2）、`LlmConfig`（Task 1）
- Produces:
  - `function openDatabase(path: string): DatabaseSync`（已建好全部表）
  - `class SqliteAppConfigRepository implements AppConfigRepository`（构造 `(db: DatabaseSync)`）

- [ ] **Step 1: 写失败测试**

`packages/api/src/adapters/db/sqlite-app-config-repository.test.ts`:
```ts
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { openDatabase } from "./sqlite";
import { SqliteAppConfigRepository } from "./sqlite-app-config-repository";

let dir: string;
let dbPath: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "mbti-sqlite-"));
  dbPath = join(dir, "test.db");
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("SqliteAppConfigRepository", () => {
  it("persists config across a reopen", async () => {
    const db1 = openDatabase(dbPath);
    await new SqliteAppConfigRepository(db1).saveLlm({
      baseURL: "https://a.co/v1",
      apiKey: "k",
      model: "m",
    });
    db1.close();

    const db2 = openDatabase(dbPath);
    const got = await new SqliteAppConfigRepository(db2).getLlm();
    db2.close();
    expect(got).toEqual({ baseURL: "https://a.co/v1", apiKey: "k", model: "m" });
  });

  it("overwrites on a second save (single row)", async () => {
    const db = openDatabase(dbPath);
    const repo = new SqliteAppConfigRepository(db);
    await repo.saveLlm({ baseURL: "https://a.co/v1", apiKey: "k", model: "m" });
    await repo.saveLlm({ baseURL: "https://b.co/v1", apiKey: "k2", model: "m2" });
    expect(await repo.getLlm()).toEqual({ baseURL: "https://b.co/v1", apiKey: "k2", model: "m2" });
    db.close();
  });
});
```

- [ ] **Step 2: 跑测试确认失败**

Run: `pnpm --filter @mbti/api exec vitest run src/adapters/db/sqlite-app-config-repository.test.ts`
Expected: FAIL — 找不到 `./sqlite`。

- [ ] **Step 3: 写实现（建库助手）**

`packages/api/src/adapters/db/sqlite.ts`:
```ts
import { DatabaseSync } from "node:sqlite";

/**
 * Open (or create) the SQLite database at `path` and ensure all tables exist.
 * Single shared schema for the desktop store — no migrations (this is a fresh
 * single-user file). `node:sqlite` is synchronous; repositories wrap it in Promises.
 */
export function openDatabase(path: string): DatabaseSync {
  const db = new DatabaseSync(path);
  db.exec(`
    CREATE TABLE IF NOT EXISTS app_config (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      base_url TEXT NOT NULL,
      api_key TEXT NOT NULL,
      model TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS targets (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      nickname TEXT NOT NULL,
      mbti TEXT NOT NULL,
      stage TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS user_profiles (
      user_id TEXT PRIMARY KEY,
      mbti TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      target_id TEXT NOT NULL,
      role TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_messages_target ON messages (target_id, created_at);
    CREATE TABLE IF NOT EXISTS target_memory (
      target_id TEXT PRIMARY KEY,
      summary TEXT,
      summary_through TEXT,
      mbti_notice TEXT
    );
    CREATE TABLE IF NOT EXISTS target_reports (
      target_id TEXT PRIMARY KEY,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);
  return db;
}
```

`packages/api/src/adapters/db/sqlite-app-config-repository.ts`:
```ts
import type { DatabaseSync } from "node:sqlite";
import type { AppConfigRepository } from "../../domain/app-config";
import type { LlmConfig } from "../../shared";

/** SQLite-backed AppConfigRepository — a single row (id = 1). */
export class SqliteAppConfigRepository implements AppConfigRepository {
  constructor(private readonly db: DatabaseSync) {}

  getLlm(): Promise<LlmConfig | null> {
    const row = this.db
      .prepare("SELECT base_url, api_key, model FROM app_config WHERE id = 1")
      .get() as { base_url: string; api_key: string; model: string } | undefined;
    return Promise.resolve(
      row ? { baseURL: row.base_url, apiKey: row.api_key, model: row.model } : null,
    );
  }

  saveLlm(cfg: LlmConfig): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO app_config (id, base_url, api_key, model) VALUES (1, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET base_url = excluded.base_url,
           api_key = excluded.api_key, model = excluded.model`,
      )
      .run(cfg.baseURL, cfg.apiKey, cfg.model);
    return Promise.resolve();
  }
}
```

- [ ] **Step 4: 跑测试确认通过（并处理 node:sqlite 类型）**

Run: `pnpm --filter @mbti/api exec vitest run src/adapters/db/sqlite-app-config-repository.test.ts`
Expected: PASS（2 个用例）。
> 若 Node 运行时报 `node:sqlite` 不存在：确认 Node ≥ 22.5（开发机为 v24，自带）；Node 22 需 `--experimental-sqlite`，可在 vitest 的 `pool`/`execArgv` 加该 flag。
Run: `pnpm --filter @mbti/api typecheck`
Expected: 通过。若报 `Cannot find module 'node:sqlite'` 的类型错误，创建 `packages/api/src/adapters/db/node-sqlite.d.ts`：
```ts
declare module "node:sqlite" {
  export class DatabaseSync {
    constructor(path: string);
    exec(sql: string): void;
    prepare(sql: string): {
      get(...params: unknown[]): unknown;
      all(...params: unknown[]): unknown[];
      run(...params: unknown[]): { changes: number; lastInsertRowid: number };
    };
    close(): void;
  }
}
```

- [ ] **Step 5: 提交**

```bash
git add packages/api/src/adapters/db/sqlite.ts packages/api/src/adapters/db/sqlite-app-config-repository.ts packages/api/src/adapters/db/sqlite-app-config-repository.test.ts
git commit -m "feat(api): add SQLite open/schema helper + app-config repository"
```

---

### Task 8: SQLite —— target + user-profile 仓储

**Files:**
- Create: `packages/api/src/adapters/db/sqlite-target-repository.ts`
- Create: `packages/api/src/adapters/db/sqlite-user-profile-repository.ts`
- Test: `packages/api/src/adapters/db/sqlite-target-repository.test.ts`

**Interfaces:**
- Consumes: `openDatabase`（Task 7）、`TargetRepository`/`UserProfileRepository` 端口、`Target`/`CreateTargetInput`/`UpdateTargetInput`/`UserProfile`/`SetUserProfileInput`/`Mbti`
- Produces: `SqliteTargetRepository`、`SqliteUserProfileRepository`（各构造 `(db: DatabaseSync)`）

- [ ] **Step 1: 写失败测试**

`packages/api/src/adapters/db/sqlite-target-repository.test.ts`:
```ts
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { openDatabase } from "./sqlite";
import { SqliteTargetRepository } from "./sqlite-target-repository";

let dir: string;
let dbPath: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "mbti-sqlite-"));
  dbPath = join(dir, "test.db");
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("SqliteTargetRepository", () => {
  it("creates, scopes by user, updates and removes — surviving reopen", async () => {
    const db1 = openDatabase(dbPath);
    const repo1 = new SqliteTargetRepository(db1);
    const created = await repo1.create("u1", { nickname: "小红", mbti: "ENFP" });
    expect(created.stage).toBe("acquaintance");
    expect(await repo1.list("u2")).toEqual([]); // scoped per user
    db1.close();

    const db2 = openDatabase(dbPath);
    const repo2 = new SqliteTargetRepository(db2);
    expect((await repo2.list("u1"))[0]?.nickname).toBe("小红");

    const updated = await repo2.update("u1", created.id, { mbti: "INFP" });
    expect(updated?.mbti).toBe("INFP");
    expect(updated?.nickname).toBe("小红");

    expect(await repo2.remove("u1", created.id)).toBe(true);
    expect(await repo2.get("u1", created.id)).toBeNull();
    db2.close();
  });
});
```

- [ ] **Step 2: 跑测试确认失败**

Run: `pnpm --filter @mbti/api exec vitest run src/adapters/db/sqlite-target-repository.test.ts`
Expected: FAIL — 找不到模块。

- [ ] **Step 3: 写实现**

`packages/api/src/adapters/db/sqlite-target-repository.ts`:
```ts
import type { DatabaseSync } from "node:sqlite";
import type { TargetRepository } from "../../domain/target";
import type { CreateTargetInput, Mbti, Target, UpdateTargetInput } from "../../shared";

interface Row {
  id: string;
  nickname: string;
  mbti: string;
  stage: string;
  created_at: string;
}
const toTarget = (r: Row): Target => ({
  id: r.id,
  nickname: r.nickname,
  mbti: r.mbti as Mbti,
  stage: r.stage as Target["stage"],
  createdAt: r.created_at,
});

/** SQLite-backed TargetRepository. Scoped by userId, mirroring the in-memory adapter. */
export class SqliteTargetRepository implements TargetRepository {
  constructor(private readonly db: DatabaseSync) {}

  list(userId: string): Promise<Target[]> {
    const rows = this.db
      .prepare("SELECT * FROM targets WHERE user_id = ? ORDER BY created_at")
      .all(userId) as Row[];
    return Promise.resolve(rows.map(toTarget));
  }

  get(userId: string, id: string): Promise<Target | null> {
    const row = this.db
      .prepare("SELECT * FROM targets WHERE user_id = ? AND id = ?")
      .get(userId, id) as Row | undefined;
    return Promise.resolve(row ? toTarget(row) : null);
  }

  create(userId: string, input: CreateTargetInput): Promise<Target> {
    const target: Target = {
      id: crypto.randomUUID(),
      stage: "acquaintance",
      createdAt: new Date().toISOString(),
      ...input,
    };
    this.db
      .prepare(
        "INSERT INTO targets (id, user_id, nickname, mbti, stage, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      )
      .run(target.id, userId, target.nickname, target.mbti, target.stage, target.createdAt);
    return Promise.resolve(target);
  }

  async update(userId: string, id: string, input: UpdateTargetInput): Promise<Target | null> {
    const existing = await this.get(userId, id);
    if (!existing) return null;
    const next: Target = {
      ...existing,
      ...(input.nickname !== undefined ? { nickname: input.nickname } : {}),
      ...(input.mbti !== undefined ? { mbti: input.mbti } : {}),
    };
    this.db
      .prepare("UPDATE targets SET nickname = ?, mbti = ? WHERE user_id = ? AND id = ?")
      .run(next.nickname, next.mbti, userId, id);
    return next;
  }

  remove(userId: string, id: string): Promise<boolean> {
    const res = this.db
      .prepare("DELETE FROM targets WHERE user_id = ? AND id = ?")
      .run(userId, id);
    // Cascade: drop the target's messages/memory/report too.
    this.db.prepare("DELETE FROM messages WHERE target_id = ?").run(id);
    this.db.prepare("DELETE FROM target_memory WHERE target_id = ?").run(id);
    this.db.prepare("DELETE FROM target_reports WHERE target_id = ?").run(id);
    return Promise.resolve(res.changes > 0);
  }
}
```

`packages/api/src/adapters/db/sqlite-user-profile-repository.ts`:
```ts
import type { DatabaseSync } from "node:sqlite";
import type { UserProfileRepository } from "../../domain/user-profile";
import type { Mbti, SetUserProfileInput, UserProfile } from "../../shared";

/** SQLite-backed UserProfileRepository (one row per user). */
export class SqliteUserProfileRepository implements UserProfileRepository {
  constructor(private readonly db: DatabaseSync) {}

  get(userId: string): Promise<UserProfile | null> {
    const row = this.db
      .prepare("SELECT mbti FROM user_profiles WHERE user_id = ?")
      .get(userId) as { mbti: string } | undefined;
    return Promise.resolve(row ? { mbti: row.mbti as Mbti } : null);
  }

  upsert(userId: string, input: SetUserProfileInput): Promise<UserProfile> {
    this.db
      .prepare(
        `INSERT INTO user_profiles (user_id, mbti) VALUES (?, ?)
         ON CONFLICT(user_id) DO UPDATE SET mbti = excluded.mbti`,
      )
      .run(userId, input.mbti);
    return Promise.resolve({ mbti: input.mbti });
  }
}
```

- [ ] **Step 4: 跑测试确认通过**

Run: `pnpm --filter @mbti/api exec vitest run src/adapters/db/sqlite-target-repository.test.ts`
Expected: PASS。
Run: `pnpm --filter @mbti/api typecheck`
Expected: 通过。

- [ ] **Step 5: 提交**

```bash
git add packages/api/src/adapters/db/sqlite-target-repository.ts packages/api/src/adapters/db/sqlite-user-profile-repository.ts packages/api/src/adapters/db/sqlite-target-repository.test.ts
git commit -m "feat(api): add SQLite target + user-profile repositories"
```

---

### Task 9: SQLite —— message + target-memory + target-report 仓储

**Files:**
- Create: `packages/api/src/adapters/db/sqlite-message-repository.ts`
- Create: `packages/api/src/adapters/db/sqlite-target-memory-repository.ts`
- Create: `packages/api/src/adapters/db/sqlite-target-report-repository.ts`
- Test: `packages/api/src/adapters/db/sqlite-chat-repositories.test.ts`

**Interfaces:**
- Consumes: `openDatabase`（Task 7）、`MessageRepository`/`TargetMemoryRepository`/`TargetReportRepository` 端口、`Message`/`MessageRole`/`TargetMemory`/`TargetReport`
- Produces: `SqliteMessageRepository`、`SqliteTargetMemoryRepository`、`SqliteTargetReportRepository`（各构造 `(db: DatabaseSync)`）

- [ ] **Step 1: 写失败测试**

`packages/api/src/adapters/db/sqlite-chat-repositories.test.ts`:
```ts
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { openDatabase } from "./sqlite";
import { SqliteMessageRepository } from "./sqlite-message-repository";
import { SqliteTargetMemoryRepository } from "./sqlite-target-memory-repository";
import { SqliteTargetReportRepository } from "./sqlite-target-report-repository";

let dir: string;
let dbPath: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "mbti-sqlite-"));
  dbPath = join(dir, "test.db");
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("SQLite chat repositories", () => {
  it("appends and lists messages in insertion order", async () => {
    const db = openDatabase(dbPath);
    const repo = new SqliteMessageRepository(db);
    await repo.append("t1", "user", "你好");
    await repo.append("t1", "assistant", "在的");
    const list = await repo.listByTarget("t1");
    expect(list.map((m) => m.content)).toEqual(["你好", "在的"]);
    db.close();
  });

  it("saves a summary without clobbering a pending mbtiNotice", async () => {
    const db = openDatabase(dbPath);
    const repo = new SqliteTargetMemoryRepository(db);
    await repo.setMbtiNotice("t1", "MBTI 改了");
    await repo.save("t1", { summary: "摘要", summaryThrough: "2026-01-01T00:00:00.000Z" });
    const mem = await repo.get("t1");
    expect(mem).toEqual({
      summary: "摘要",
      summaryThrough: "2026-01-01T00:00:00.000Z",
      mbtiNotice: "MBTI 改了",
    });
    await repo.clearMbtiNotice("t1");
    expect((await repo.get("t1"))?.mbtiNotice).toBeNull();
    db.close();
  });

  it("keeps the original createdAt when a report is overwritten", async () => {
    const db = openDatabase(dbPath);
    const repo = new SqliteTargetReportRepository(db);
    await repo.save("t1", "v1");
    const first = await repo.get("t1");
    await repo.save("t1", "v2");
    const second = await repo.get("t1");
    expect(second?.content).toBe("v2");
    expect(second?.createdAt).toBe(first?.createdAt);
    await repo.remove("t1");
    expect(await repo.get("t1")).toBeNull();
    db.close();
  });
});
```

- [ ] **Step 2: 跑测试确认失败**

Run: `pnpm --filter @mbti/api exec vitest run src/adapters/db/sqlite-chat-repositories.test.ts`
Expected: FAIL — 找不到模块。

- [ ] **Step 3: 写实现**

`packages/api/src/adapters/db/sqlite-message-repository.ts`:
```ts
import type { DatabaseSync } from "node:sqlite";
import type { MessageRepository } from "../../domain/message";
import type { Message, MessageRole } from "../../shared";

interface Row { id: string; role: string; content: string; created_at: string }

/** SQLite-backed MessageRepository. Ordered by created_at (then rowid for ties). */
export class SqliteMessageRepository implements MessageRepository {
  constructor(private readonly db: DatabaseSync) {}

  listByTarget(targetId: string): Promise<Message[]> {
    const rows = this.db
      .prepare("SELECT id, role, content, created_at FROM messages WHERE target_id = ? ORDER BY created_at, rowid")
      .all(targetId) as Row[];
    return Promise.resolve(
      rows.map((r) => ({
        id: r.id,
        role: r.role as MessageRole,
        content: r.content,
        createdAt: r.created_at,
      })),
    );
  }

  append(targetId: string, role: MessageRole, content: string): Promise<Message> {
    const message: Message = {
      id: crypto.randomUUID(),
      role,
      content,
      createdAt: new Date().toISOString(),
    };
    this.db
      .prepare("INSERT INTO messages (id, target_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)")
      .run(message.id, targetId, role, content, message.createdAt);
    return Promise.resolve(message);
  }
}
```

`packages/api/src/adapters/db/sqlite-target-memory-repository.ts`:
```ts
import type { DatabaseSync } from "node:sqlite";
import type { TargetMemory, TargetMemoryRepository } from "../../domain/target-memory";

interface Row { summary: string | null; summary_through: string | null; mbti_notice: string | null }

/** SQLite-backed TargetMemoryRepository (one row per target). */
export class SqliteTargetMemoryRepository implements TargetMemoryRepository {
  constructor(private readonly db: DatabaseSync) {}

  get(targetId: string): Promise<TargetMemory | null> {
    const row = this.db
      .prepare("SELECT summary, summary_through, mbti_notice FROM target_memory WHERE target_id = ?")
      .get(targetId) as Row | undefined;
    return Promise.resolve(
      row
        ? { summary: row.summary, summaryThrough: row.summary_through, mbtiNotice: row.mbti_notice }
        : null,
    );
  }

  save(
    targetId: string,
    memory: { summary: string | null; summaryThrough: string | null },
  ): Promise<void> {
    // Upsert summary fields; never touch mbti_notice (preserve a pending notice).
    this.db
      .prepare(
        `INSERT INTO target_memory (target_id, summary, summary_through, mbti_notice)
         VALUES (?, ?, ?, NULL)
         ON CONFLICT(target_id) DO UPDATE SET summary = excluded.summary,
           summary_through = excluded.summary_through`,
      )
      .run(targetId, memory.summary, memory.summaryThrough);
    return Promise.resolve();
  }

  setMbtiNotice(targetId: string, notice: string): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO target_memory (target_id, summary, summary_through, mbti_notice)
         VALUES (?, NULL, NULL, ?)
         ON CONFLICT(target_id) DO UPDATE SET mbti_notice = excluded.mbti_notice`,
      )
      .run(targetId, notice);
    return Promise.resolve();
  }

  clearMbtiNotice(targetId: string): Promise<void> {
    this.db
      .prepare("UPDATE target_memory SET mbti_notice = NULL WHERE target_id = ?")
      .run(targetId);
    return Promise.resolve();
  }
}
```

`packages/api/src/adapters/db/sqlite-target-report-repository.ts`:
```ts
import type { DatabaseSync } from "node:sqlite";
import type { TargetReport, TargetReportRepository } from "../../domain/target-report";

interface Row { content: string; created_at: string }

/** SQLite-backed TargetReportRepository (one row per target). */
export class SqliteTargetReportRepository implements TargetReportRepository {
  constructor(private readonly db: DatabaseSync) {}

  get(targetId: string): Promise<TargetReport | null> {
    const row = this.db
      .prepare("SELECT content, created_at FROM target_reports WHERE target_id = ?")
      .get(targetId) as Row | undefined;
    return Promise.resolve(row ? { content: row.content, createdAt: row.created_at } : null);
  }

  save(targetId: string, content: string): Promise<void> {
    // Keep the original createdAt on overwrite (regeneration); set it the first time.
    this.db
      .prepare(
        `INSERT INTO target_reports (target_id, content, created_at) VALUES (?, ?, ?)
         ON CONFLICT(target_id) DO UPDATE SET content = excluded.content`,
      )
      .run(targetId, content, new Date().toISOString());
    return Promise.resolve();
  }

  remove(targetId: string): Promise<void> {
    this.db.prepare("DELETE FROM target_reports WHERE target_id = ?").run(targetId);
    return Promise.resolve();
  }
}
```

- [ ] **Step 4: 跑测试确认通过**

Run: `pnpm --filter @mbti/api exec vitest run src/adapters/db/sqlite-chat-repositories.test.ts`
Expected: PASS（3 个用例）。
Run: `pnpm --filter @mbti/api typecheck`
Expected: 通过。

- [ ] **Step 5: 提交**

```bash
git add packages/api/src/adapters/db/sqlite-message-repository.ts packages/api/src/adapters/db/sqlite-target-memory-repository.ts packages/api/src/adapters/db/sqlite-target-report-repository.ts packages/api/src/adapters/db/sqlite-chat-repositories.test.ts
git commit -m "feat(api): add SQLite message/target-memory/target-report repositories"
```

---

### Task 10: 桌面装配 — main.ts 接 SQLite + ConfigurableLLM

**Files:**
- Modify: `packages/desktop/main.ts:1-24`
- Modify: `packages/desktop/run-deno-desktop.ps1`（若 deno task 在别处定义 net/read/write 权限，则同步那处；见 Step 3 说明）

**Interfaces:**
- Consumes: `openDatabase`、`Sqlite*Repository`（Task 7-9）、`ConfigurableLLM`、`OpenAiLlmProbe`（Task 3）、`FakeAuth`（已存在）、`AppDeps`（Task 5）

- [ ] **Step 1: 改写 buildDesktopDeps**

`packages/desktop/main.ts` 顶部 import 段替换为（去掉 InMemory*/FakeLLM，加 SQLite + ConfigurableLLM + probe + node:path/fs via Deno）：
```ts
import { createApp, type AppDeps } from "../api/src/app.ts";
import { FakeAuth } from "../api/src/adapters/auth/fake-auth.ts";
import { openDatabase } from "../api/src/adapters/db/sqlite.ts";
import { SqliteAppConfigRepository } from "../api/src/adapters/db/sqlite-app-config-repository.ts";
import { SqliteMessageRepository } from "../api/src/adapters/db/sqlite-message-repository.ts";
import { SqliteTargetMemoryRepository } from "../api/src/adapters/db/sqlite-target-memory-repository.ts";
import { SqliteTargetReportRepository } from "../api/src/adapters/db/sqlite-target-report-repository.ts";
import { SqliteTargetRepository } from "../api/src/adapters/db/sqlite-target-repository.ts";
import { SqliteUserProfileRepository } from "../api/src/adapters/db/sqlite-user-profile-repository.ts";
import { ConfigurableLLM } from "../api/src/adapters/llm/configurable-llm.ts";
import { OpenAiLlmProbe } from "../api/src/adapters/llm/openai-llm-probe.ts";
```

把 `buildDesktopDeps` 函数替换为：
```ts
function dataDbPath(): string {
  // %APPDATA%/mbti-lover/mbti.db — falls back to the user home if APPDATA is unset.
  const base = Deno.env.get("APPDATA") ?? Deno.env.get("HOME") ?? ".";
  const dir = `${base}/mbti-lover`;
  Deno.mkdirSync(dir, { recursive: true });
  return `${dir}/mbti.db`;
}

function buildDesktopDeps(): AppDeps {
  const db = openDatabase(dataDbPath());
  const appConfigRepo = new SqliteAppConfigRepository(db);
  return {
    targetRepo: new SqliteTargetRepository(db),
    userProfileRepo: new SqliteUserProfileRepository(db),
    messageRepo: new SqliteMessageRepository(db),
    targetMemoryRepo: new SqliteTargetMemoryRepository(db),
    targetReportRepo: new SqliteTargetReportRepository(db),
    appConfigRepo,
    auth: new FakeAuth({ userId: "desktop-dev" }, undefined, { enableAuthRoutes: true }),
    llm: new ConfigurableLLM(appConfigRepo),
    llmProbe: new OpenAiLlmProbe(),
  };
}
```

并把 `/api/desktop/health` 响应里的 `storage`/`llm` 字段更新为真实值：
```ts
      storage: "sqlite",
      auth: "fake",
      llm: "configurable",
```

- [ ] **Step 2: 更新 Deno 权限**

打开定义 `desktop:dev`/`desktop:build` 的 deno 配置（`deno.json`/`deno.jsonc`，由 `run-deno-desktop.ps1` 的 `deno task` 调用）。给这些 task 的 deno 运行加上：`--allow-net --allow-read --allow-write --allow-env`（读 `APPDATA`、读写 db 目录、读 `web/dist`）。
> 若权限以 `--allow-all` 形式已存在，则无需改动；确认即可。

- [ ] **Step 3: 手动验证（关库重开数据仍在）**

```bash
pnpm build:web
pnpm desktop:dev
```
Expected：窗口打开 → 新增一个对象、改自己 MBTI → 关闭 App → 再 `pnpm desktop:dev` → 对象与 MBTI 仍在（数据落在 `%APPDATA%/mbti-lover/mbti.db`）。未配置 LLM 时，点"生成兼容报告"应得到"请先配置模型"提示（Task 12 后）。

- [ ] **Step 4: 提交**

```bash
git add packages/desktop/main.ts deno.json deno.jsonc 2>/dev/null
git commit -m "feat(desktop): wire SQLite store + ConfigurableLLM into the desktop app"
```

---

### Task 11: 前端 — 设置页、设置 hook、顶栏入口

**Files:**
- Create: `packages/web/src/domains/settings/use-llm-settings.ts`
- Create: `packages/web/src/domains/settings/llm-settings-form.tsx`
- Create: `packages/web/src/pages/settings/settings-page.tsx`
- Modify: `packages/web/src/App.tsx`（加 `/settings` 路由）
- Modify: `packages/web/src/foundation/layout/app-shell.tsx`（加「设置」、删「退出」）
- Test: `packages/web/src/domains/settings/llm-settings-form.test.tsx`

**Interfaces:**
- Consumes: `client.settings.*`（Task 6）、`Input`/`Label`/`Button`、`useAsyncAction`
- Produces: `useLlmSettings()`、`<LlmSettingsForm/>`、`<SettingsPage/>`、路由 `/settings`

- [ ] **Step 1: 写失败测试**

`packages/web/src/domains/settings/llm-settings-form.test.tsx`:
```tsx
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../../foundation/api/client";
import { LlmSettingsForm } from "./llm-settings-form";

vi.mock("../../foundation/api/client", () => ({
  api: { settings: { getLlm: vi.fn(), saveLlm: vi.fn(), testLlm: vi.fn() } },
  UNAUTHORIZED_EVENT: "mbti:unauthorized",
}));

const mockGet = vi.mocked(api.settings.getLlm);
const mockSave = vi.mocked(api.settings.saveLlm);

describe("LlmSettingsForm", () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockSave.mockReset();
  });

  it("prefills baseURL/model and saves on submit", async () => {
    mockGet.mockResolvedValue({ baseURL: "https://a.co/v1", model: "m", hasApiKey: true });
    mockSave.mockResolvedValue({ baseURL: "https://b.co/v1", model: "m2", hasApiKey: true });
    render(<LlmSettingsForm />);

    const url = (await screen.findByLabelText("接口地址")) as HTMLInputElement;
    expect(url.value).toBe("https://a.co/v1");
    fireEvent.change(url, { target: { value: "https://b.co/v1" } });
    fireEvent.change(screen.getByLabelText("模型"), { target: { value: "m2" } });
    fireEvent.click(screen.getByRole("button", { name: "保存" }));

    await waitFor(() =>
      expect(mockSave).toHaveBeenCalledWith({ baseURL: "https://b.co/v1", apiKey: "", model: "m2" }),
    );
  });
});
```

- [ ] **Step 2: 跑测试确认失败**

Run: `pnpm --filter @mbti/web exec vitest run src/domains/settings/llm-settings-form.test.tsx`
Expected: FAIL — 找不到 `./llm-settings-form`。

- [ ] **Step 3: 写实现 — hook**

`packages/web/src/domains/settings/use-llm-settings.ts`:
```ts
import { useEffect, useState } from "react";
import { api } from "../../foundation/api/client";

export interface LlmSettings {
  baseURL: string;
  model: string;
  hasApiKey: boolean;
}

/** Load the current (key-less) LLM settings view. */
export function useLlmSettings() {
  const [settings, setSettings] = useState<LlmSettings | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api.settings
      .getLlm()
      .then((s) => active && setSettings(s))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  return { settings, loading };
}
```

- [ ] **Step 4: 写实现 — 表单**

`packages/web/src/domains/settings/llm-settings-form.tsx`:
```tsx
import { useEffect, useState } from "react";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { api } from "../../foundation/api/client";
import { useAsyncAction } from "../../foundation/lib/use-async-action";
import { useLlmSettings } from "./use-llm-settings";

/** Configure the OpenAI-compatible LLM (baseURL / apiKey / model) + test the connection. */
export function LlmSettingsForm() {
  const { settings, loading } = useLlmSettings();
  const save = useAsyncAction();
  const test = useAsyncAction();
  const [baseURL, setBaseURL] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState("");
  const [testResult, setTestResult] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (settings) {
      setBaseURL(settings.baseURL);
      setModel(settings.model);
    }
  }, [settings]);

  const onSave = () => {
    setSaved(false);
    save.run(
      async () => {
        await api.settings.saveLlm({ baseURL, apiKey, model });
        setApiKey("");
        setSaved(true);
      },
      () => "保存失败,请检查填写",
    );
  };

  const onTest = () => {
    setTestResult(null);
    test.run(
      async () => {
        const r = await api.settings.testLlm({ baseURL, apiKey, model });
        setTestResult(r.ok ? "连接成功" : `连接失败：${r.error ?? "未知错误"}`);
      },
      () => "测试失败,请重试",
    );
  };

  if (loading) return <p className="text-neutral-500 text-sm">加载中…</p>;

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <Label htmlFor="llm-base-url">接口地址</Label>
        <Input
          id="llm-base-url"
          value={baseURL}
          onChange={(e) => setBaseURL(e.target.value)}
          placeholder="https://api.deepseek.com/v1"
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="llm-api-key">API Key</Label>
        <Input
          id="llm-api-key"
          type="password"
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
          placeholder={settings?.hasApiKey ? "已保存,留空表示不修改" : "sk-..."}
        />
      </div>
      <div className="space-y-1">
        <Label htmlFor="llm-model">模型</Label>
        <Input
          id="llm-model"
          value={model}
          onChange={(e) => setModel(e.target.value)}
          placeholder="deepseek-chat"
        />
      </div>
      <div className="flex items-center gap-3">
        <Button onClick={onSave} disabled={save.pending}>
          {save.pending ? "保存中…" : "保存"}
        </Button>
        <Button variant="ghost" onClick={onTest} disabled={test.pending}>
          {test.pending ? "测试中…" : "测试连接"}
        </Button>
      </div>
      {saved && <p className="text-green-600 text-sm">已保存</p>}
      {save.error && <p className="text-red-600 text-sm">{save.error}</p>}
      {testResult && <p className="text-neutral-600 text-sm">{testResult}</p>}
      {test.error && <p className="text-red-600 text-sm">{test.error}</p>}
    </div>
  );
}
```
> 确认 `Label` 组件接受 `htmlFor` 并渲染为 `<label>`（现有 `components/ui/label.tsx`）。`screen.getByLabelText` 依赖 `htmlFor`↔`id` 关联。

- [ ] **Step 5: 写实现 — 页面 + 路由 + 顶栏**

`packages/web/src/pages/settings/settings-page.tsx`:
```tsx
import { Link } from "react-router-dom";
import { LlmSettingsForm } from "../../domains/settings/llm-settings-form";

/** Full-page settings (LLM config). Back to the hub, top-left. */
export function SettingsPage() {
  return (
    <div>
      <Link to="/" className="text-sm text-violet-600">
        ← 返回
      </Link>
      <h1 className="mt-2 font-semibold text-lg">设置 · 模型配置</h1>
      <p className="text-neutral-500 text-sm">配置一个 OpenAI 兼容的接口,聊天与报告将使用它。</p>
      <div className="mt-4">
        <LlmSettingsForm />
      </div>
    </div>
  );
}
```

`packages/web/src/App.tsx`：import 并在 `AppShell` 的 children 里、`/targets/:id/chat` 之后加：
```tsx
import { SettingsPage } from "./pages/settings/settings-page";
```
```tsx
              { path: "/settings", element: <SettingsPage /> },
```

`packages/web/src/foundation/layout/app-shell.tsx`：把右侧那段替换为（去掉 `signOut`/`退出`，加「设置」）：
```tsx
          <div className="flex items-center gap-3">
            {user && <span className="text-neutral-500 text-sm">{user.name}</span>}
            <Link to="/onboarding" className="text-neutral-500 text-sm hover:text-neutral-900">
              修改 MBTI
            </Link>
            <Link to="/settings" className="text-neutral-500 text-sm hover:text-neutral-900">
              设置
            </Link>
          </div>
```
并删除现在未用的 `useNavigate`/`api`/`signOut`（保留 `useSession` 取 `user`；`refresh` 不再需要可移除）。

- [ ] **Step 6: 跑测试确认通过**

Run: `pnpm --filter @mbti/web exec vitest run src/domains/settings/llm-settings-form.test.tsx`
Expected: PASS。
Run: `pnpm --filter @mbti/web typecheck`
Expected: 通过。

- [ ] **Step 7: 提交**

```bash
git add packages/web/src/domains/settings packages/web/src/pages/settings packages/web/src/App.tsx packages/web/src/foundation/layout/app-shell.tsx
git commit -m "feat(web): add settings page (LLM config) + top-bar entry, drop sign-out"
```

---

### Task 12: 前端 — 未配置 LLM 的引导（报告页 + 聊天页）

**Files:**
- Modify: `packages/web/src/domains/report/report-panel.tsx`
- Modify: `packages/web/src/domains/chat/use-chat.ts`
- Modify: `packages/web/src/pages/chat/chat-page.tsx`
- Test: `packages/web/src/domains/report/report-panel.test.tsx`（已存在,新增一个用例）

**Interfaces:**
- Consumes: `ApiError`（`@mbti/client`，含 `.status`）
- Produces: 报告/聊天在 `409` 时显示"请先在设置里配置模型"+ 跳 `/settings` 链接

- [ ] **Step 1: 写失败测试（报告页 409）**

在 `packages/web/src/domains/report/report-panel.test.tsx` 中新增一个用例（沿用该文件现有的 mock 与 render 助手；若文件 mock 了 `api.targets.generateReport`，让其 reject 一个带 `status:409` 的 `ApiError`）：
```tsx
it("prompts to configure the model when generation returns 409", async () => {
  // 现有 mock：api.targets.report 解析为 { report: null }
  // 让生成抛 409
  const { ApiError } = await import("@mbti/client");
  // @ts-expect-error mocked
  api.targets.generateReport.mockRejectedValue(new ApiError(409));
  // …render ReportPanel（沿用该文件已有 renderPanel 助手）…
  // 点击「生成兼容报告」后：
  // expect(await screen.findByText(/配置模型/)).toBeTruthy();
  // expect(screen.getByRole("link", { name: /设置/ })).toBeTruthy();
});
```
> 具体 render/断言行须对齐该测试文件现有写法（mock 形状、是否用 MemoryRouter）。若现有文件未用 Router，本用例需用 `MemoryRouter` 包裹以渲染 `<Link>`。

- [ ] **Step 2: 跑测试确认失败**

Run: `pnpm --filter @mbti/web exec vitest run src/domains/report/report-panel.test.tsx`
Expected: FAIL — 找不到"配置模型"文案/链接。

- [ ] **Step 3: 写实现 — 报告页**

`packages/web/src/domains/report/report-panel.tsx`：
- import：
```tsx
import { ApiError } from "@mbti/client";
import { Link } from "react-router-dom";
```
- 加状态 `const [needsConfig, setNeedsConfig] = useState(false);`
- `generate` 改为在失败时识别 409：
```tsx
  const generate = () =>
    gen.run(
      async () => {
        setNeedsConfig(false);
        const { report: generated } = await api.targets.generateReport(targetId);
        setReport(generated);
      },
      (err) => {
        if (err instanceof ApiError && err.status === 409) {
          setNeedsConfig(true);
          return "请先在设置里配置模型";
        }
        return "生成失败,请重试";
      },
    );
```
- 在未生成报告的那个块里，`gen.error` 行下方加：
```tsx
        {needsConfig && (
          <Link to="/settings" className="mt-2 block text-sm text-violet-600">
            前往设置 →
          </Link>
        )}
```

- [ ] **Step 4: 写实现 — 聊天**

`packages/web/src/domains/chat/use-chat.ts`：
- import：`import { ApiError } from "@mbti/client";`
- 新增 state：`const [needsConfig, setNeedsConfig] = useState(false);`
- `send` 起始 `setFailed(null);` 旁加 `setNeedsConfig(false);`
- `catch` 块里，`if (!aborted) setFailed(content);` 之前加：
```ts
        if (err instanceof ApiError && err.status === 409) {
          setNeedsConfig(true);
          return; // not a transient failure — show the config prompt
        }
```
- 返回对象里加 `needsConfig,`

`packages/web/src/pages/chat/chat-page.tsx`：从 `useChat` 解构出 `needsConfig`，在输入区附近渲染：
```tsx
      {needsConfig && (
        <p className="text-sm text-neutral-600">
          请先在设置里配置模型 ·{" "}
          <Link to="/settings" className="text-violet-600">
            前往设置
          </Link>
        </p>
      )}
```
（确保 `chat-page.tsx` 顶部已 import `Link`，并把 `needsConfig` 加入 `useChat()` 解构。）

- [ ] **Step 5: 跑测试确认通过**

Run: `pnpm --filter @mbti/web exec vitest run src/domains/report/report-panel.test.tsx`
Expected: PASS。
Run: `pnpm --filter @mbti/web typecheck`
Expected: 通过。

- [ ] **Step 6: 提交**

```bash
git add packages/web/src/domains/report/report-panel.tsx packages/web/src/domains/chat/use-chat.ts packages/web/src/pages/chat/chat-page.tsx packages/web/src/domains/report/report-panel.test.tsx
git commit -m "feat(web): prompt to configure the model on llm_not_configured (409)"
```

---

### Task 13: 全套 Harness 收尾

**Files:** 无（仅运行门禁，按需修复）

- [ ] **Step 1: 跑全套门禁**

```bash
pnpm typecheck
pnpm test
pnpm dep-check
pnpm knip
pnpm cpd
pnpm check
```
Expected：全绿。常见需修：
- **knip**：若 `OpenAiLlmProbe`/某 SQLite 适配器报"未使用",确认 `index.ts`/`main.ts`/测试确实引用了它们。
- **cpd（≤5%）**：6 个 SQLite 适配器结构相似可能触发重复阈值；若超标，把"行转对象"等公共片段抽到 `sqlite.ts` 的小工具函数，或在 `.jscpd.json` 合理范围内豁免 `*-repository.ts`（优先抽公共函数）。
- **biome**：`pnpm check` 会自动 `--write` 修格式。

- [ ] **Step 2: 验收对照 spec §8**

逐条手动确认：
1. 数据重启仍在（Task 10 已验）。
2. 未配置时报告/聊天有友好提示 + 跳设置（Task 12）。
3. 填入有效配置 → 测试连接成功 → 报告/聊天真实输出、无需重启（手动用真实 key 验一次）。
4. 顶栏含「设置」、无「退出」；登录页不出现。
5. Harness 全绿。

- [ ] **Step 3: 最终提交**

```bash
git add -A
git commit -m "chore: pass full harness for desktop real-capabilities slice"
```

---

## 自检记录（writing-plans self-review）

- **Spec 覆盖**：§2 可配置 LLM→Task 3/5；§3.1 端口→Task 2；§3.2 ConfigurableLLM→Task 3；§3.3 SQLite 仓储→Task 7/8/9；§3.4 服务+路由→Task 4/5；§3.5 409→Task 5/12；§4 桌面装配→Task 10；§5 前端设置页+顶栏→Task 11、未配置体验→Task 12；§6 测试→分散在各 Task；§8 验收→Task 13。无遗漏。
- **占位符**：前端两处测试（Task 12 Step 1、引用既有测试文件写法）保留了"对齐现有文件写法"的说明——因这两个既有测试文件的精确 mock 形状需实现时现读，已给出足够的断言意图与降级方案（用 MemoryRouter 包裹），非空泛 TODO。
- **类型一致性**：`AppConfigRepository.getLlm/saveLlm`、`AppConfigService.getLlm/getLlmPublic/saveLlm/testLlm`、`LlmConfig{baseURL,apiKey,model}`、`SaveLlmConfigInput{baseURL,apiKey?,model}`、`LlmConfigPublic{baseURL,model,hasApiKey}`、`ConfigurableLLM(config)`、`LlmProbe.probe`、错误类名 `LLMNotConfiguredError`/`MissingApiKeyError` 在各 Task 间一致。

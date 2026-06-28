# 桌面端接真实能力 — 设计文档

- 日期：2026-06-28
- 状态：已认可，待写实现计划
- 范围包：`packages/api`、`packages/web`、`packages/client`、`packages/desktop`

## 1. 背景与目标

项目正式转为**纯桌面、单用户、本地**应用。当前桌面端（`packages/desktop/main.ts`）全程注入 `InMemory*` 仓储 + `FakeLLM` + `FakeAuth`，导致：

- **重启即丢数据**（内存仓储）；
- **聊天/报告是假数据**（FakeLLM）。

本设计把桌面端升级为"真实可用"，三块工作，全部走 ports & adapters，**对 `createApp` / typed client / 现有测试零侵入**：

1. **SQLite 持久化** — 一组 SQLite 仓储适配器替换 5 个 `InMemory*`。
2. **可配置 LLM** — `ConfigurableLLM` 包装器 + 应用配置端口，运行时从 SQLite 读 LLM 配置，改完即时生效、无需重启。
3. **设置页** — 顶栏新增「设置」入口，`/settings` 页填 LLM 三项 + 测试连接。

### 认证决策（不改）

认证维持现状：桌面端 `FakeAuth`（开启 `enableAuthRoutes`）的 `get-session` 永远返回固定本地用户（`desktop-dev` / `Desktop Demo`），前端 `SessionProvider` 启动即拿到会话、`RequireAuth` 直接放行，**登录页永不出现**。

- 后端：一行不动。Better Auth / Postgres / SMTP 等适配器**保留但不接线**（dormant）。
- 前端：登录/注册/找回/重置/验证页面作为**死路由保留**，不删。
- 唯一前端清理：顶栏去掉「退出」按钮（纯桌面单用户下点了只会弹进死掉的 `/login`）。
- `userId`：内部固定为本地用户 id，services/repos 的 `userId` 参数签名全不动，桌面端永远传该固定值。

### 非目标（YAGNI）

- 不引入多用户、不恢复网页版认证。
- 不为 SQLite 引入 Drizzle migration（那套是给 Postgres 的；SQLite 用 `CREATE TABLE IF NOT EXISTS`）。
- apiKey 不做加密存储（本地单用户机器，MVP 明文存 SQLite 可接受）。
- 不做"演化画像"闭环（另列独立工作）。

## 2. 核心方案：运行时可配置的 LLM

采用**包装适配器 + 配置存储**（方案 A）。其余被否方案：

- 方案 B（改配置后重建整个 app）：要管理实例生命周期、丢进行中 SSE 流，体验差。
- 方案 C（配置走 env / 配置文件，改完重启）：设置页形同虚设。

`ConfigurableLLM` 实现 `LLMPort`，构造时注入 `AppConfigRepository`。每次 `complete/stream`：

- 读 `getLlm()`；有配置 → 构造/缓存内部 `OpenAICompatibleLLM`（配置变化时重建）并委托；
- 无配置 → 抛 `LLMNotConfiguredError`（新增，置于 `domain/llm.ts`，与 `ContextOverflowError` 并列）。

`createApp` 仍只接收一个 `LLMPort`，无需改动；桌面端注入 `ConfigurableLLM`，VPS/测试可继续注入别的实现。

## 3. 后端变更（`packages/api`）

### 3.1 新端口 `AppConfigRepository`（`domain/app-config.ts`）

```ts
interface LlmConfig { baseURL: string; apiKey: string; model: string; }
interface AppConfigRepository {
  getLlm(): Promise<LlmConfig | null>;
  saveLlm(cfg: LlmConfig): Promise<void>;
}
```

配套 `InMemoryAppConfigRepository`（测试/默认）+ `SqliteAppConfigRepository`。

### 3.2 `ConfigurableLLM`（`adapters/llm/configurable-llm.ts`）

实现 `LLMPort`，逻辑见 §2。内部缓存上次配置与对应 `OpenAICompatibleLLM`，配置三元组变化时重建。

### 3.3 SQLite 仓储适配器（`adapters/db/sqlite-*.ts`）

用 Deno 内置 `node:sqlite`，实现 6 个仓储端口：target / user-profile / message / target-memory / target-report / app-config。一个共享的 `ensureSchema(db)` 在首次打开建表（`CREATE TABLE IF NOT EXISTS`）。表结构对齐现有 in-memory 实现的数据形状与 Drizzle schema 字段（仅作参照，不复用其 migration）。

> 注意：`node:sqlite` 在 Deno 运行时可用，但在 `packages/api` 的 Vitest（Node）环境下亦需可运行以便测试。若 Node 版本不带 `node:sqlite`，SQLite 适配器测试改用同一 API 的兼容库或在 Deno 下跑——实现计划阶段确认运行时矩阵后定。

### 3.4 设置服务与路由

新增 `AppConfigService`（`services/app-config-service.ts`），依赖 `AppConfigRepository` 端口，封装"保存时 apiKey 留空则沿用旧 key""探活"等逻辑。与 `TargetService` 等一致，在 `createApp` 的中间件里注入 context（`c.set("appConfigService", …)`），新增依赖加入 `AppDeps`（`appConfigRepo: AppConfigRepository`）。

路由 `routes/settings.ts`（薄 HTTP 层，从 context 取 `appConfigService`），挂入 `createApp`：

- `GET /api/settings/llm` → `{ baseURL, model, hasApiKey }`，**绝不回传 apiKey 明文**。
- `PUT /api/settings/llm` → zod 校验后保存（schema 置于 `shared/schemas/app-config.ts`）。apiKey 留空表示"沿用已存的 key"。
- `POST /api/settings/llm/test` → 用提交配置发最小 `complete` 探活，返回 `{ ok }` 或 `{ ok:false, error }`（错误信息截断）。

路由从 context 取 service，遵循现有薄 HTTP 层约定。

### 3.5 未配置时的错误传播

报告/聊天触发 `LLMNotConfiguredError` → 路由返回 `409 { error: "llm_not_configured" }`。

## 4. 桌面装配（`packages/desktop`）

`main.ts` 的 `buildDesktopDeps()`：

- DB 文件：`%APPDATA%/mbti-lover/mbti.db`（`Deno.env.get("APPDATA")`；目录缺失则 `Deno.mkdirSync(..., { recursive: true })`）。
- 5 个仓储 → `Sqlite*Repository`；新增 `SqliteAppConfigRepository`。
- `llm: new ConfigurableLLM(appConfigRepo)`（不再 `FakeLLM`）。
- `auth`：维持 `FakeAuth`（固定本地用户）。

Deno 权限：现有 `--allow-net` 之外补 `--allow-read` / `--allow-write`（指向 db 目录）、`--allow-env`（读 `APPDATA`）。`run-deno-desktop.ps1` / deno task 同步更新。

## 5. 前端变更（`packages/web`，沿用现有 shadcn/ui 与分层）

- **顶栏**（`foundation/layout/app-shell.tsx`）：「修改 MBTI」旁加 `<Link to="/settings">设置</Link>`；删除「退出」按钮与 `signOut`。
- **新页面** `pages/settings/settings-page.tsx`，路由 `/settings`，置于 `RequireProfile` + `AppShell` 下（与 report/chat 同级）。
- **新 domain** `domains/settings/`：
  - `use-llm-settings.ts` — 封装 GET/PUT/test 三调用的 hook；
  - `llm-settings-form.tsx` — baseURL / apiKey / model 三个 `Input` + `Label`，「测试连接」与「保存」两个 `Button`，用 `foundation/lib/use-async-action` 管 loading/错误。apiKey 字段 `type="password"`，留空= 不改动已存 key。
- **client SDK**（`packages/client`）：新增 `settings.getLlm()` / `saveLlm()` / `testLlm()`，与 `targets`/`profile` 同风格。
- **未配置体验**：报告页/聊天页捕获 `409 llm_not_configured`，显示"请先在设置里配置模型"并给跳 `/settings` 的链接。

控件全部用 `components/ui/*` 原语，不自创样式。

## 6. 测试

- **单元**：
  - `ConfigurableLLM`（fake config repo + fake 内部 llm）：无配置抛 `LLMNotConfiguredError`；有配置委托；配置变更重建内部 client。
  - `shared/schemas/app-config` 的 zod 校验。
- **集成**（`packages/client`，in-memory config repo）：
  - `PUT /settings/llm` → `GET` 见 `hasApiKey:true` 且不回传明文 key；
  - 未配置时 chat/report 返回 `409 llm_not_configured`。
- **SQLite 适配器**：针对真实临时文件库的适配器测试——建库→存取→重开仍在。
- `FakeLLM` 与现有测试保持不动。

## 7. 风险与开放问题

- **`node:sqlite` 运行时矩阵**：Deno 内置可用；`packages/api` 的 Node/Vitest 测试侧需确认可用版本，否则 SQLite 适配器测试需调整运行方式。实现计划阶段先验证。
- **配置即时生效**：`ConfigurableLLM` 重建内部 client 的判定基于配置三元组比较，需保证保存后下一次调用即用新配置。
- **apiKey 明文**：MVP 接受；若未来要加密，仅替换 `SqliteAppConfigRepository` 一处。

## 8. 验收标准

1. 启动桌面端，新增对象、改 MBTI、生成报告、聊天后**关闭再打开，数据仍在**。
2. 未配置 LLM 时，生成报告/聊天给出友好提示并可一键跳设置页。
3. 设置页填入有效 OpenAI 兼容配置 → 「测试连接」成功 → 报告/聊天返回**真实模型**输出，**无需重启**。
4. 顶栏含「设置」、无「退出」；登录页不出现。
5. 全套 Harness（typecheck / test / dep-check / knip / cpd / biome）通过。

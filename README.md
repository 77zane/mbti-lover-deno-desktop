# MBTI 恋爱大师 · MBTI Lover

> 简体中文 | [English](#english)

基于 MBTI 的恋爱陪伴应用。用户记录自己的 MBTI 与一个或多个**心动对象**(各自手动标注 MBTI),应用为每个对象生成一份**契合度报告**——它是一份会随对话演化的**关系画像**的初始版本——并提供一对一的**陪伴聊天**(被动问答),聊天沉淀下来的**记忆**会持续刷新这份画像。关系阶段是**隐式**的,藏在对话与记忆里,而非手动开关。

- pnpm monorepo,全 TypeScript。
- **Provider-agnostic**:LLM 走 OpenAI 兼容接口;数据库 / LLM / 认证 / 邮件全部位于可替换的适配器(ports & adapters)之后,换供应商 = 重写一个适配器。
- **Backend-first**:先建 API,通过 typed `@mbti/client` SDK 暴露;集成测试与前端共用同一个 client。
- **可移植运行时**:跑在普通 Node 上(Hono + `@hono/node-server`),自托管于中国大陆可达的 VPS,**不依赖 Cloudflare 边缘**,无厂商锁定。

## 目录结构

| 包 | 说明 |
|---|---|
| `packages/api` | Hono API(Node 运行时)——全部业务逻辑,ports & adapters 分层(`domain` / `services` / `adapters` / `routes` / `prompts`) |
| `packages/web` | React + Vite SPA —— client SDK 之上的"一层皮" |
| `packages/client` | API 的 typed SDK(Hono RPC),测试与前端共用 |

`packages/api/src/adapters` 下每个外部依赖都有可替换实现:`db`(Postgres / 内存)、`llm`(OpenAI 兼容 / fake)、`auth`(Better Auth / fake)、`email`(SMTP / console)。未配置环境变量时自动回退到内存 + fake 实现,**无需数据库与 LLM 即可本地起跑**。

## 快速开始

```bash
pnpm install      # 安装依赖并装好 git hooks
cp packages/api/.env.example packages/api/.env   # 按需填写;留空则用内存 + fake 适配器
pnpm dev          # 并行启动各包(web: 5173,api: 8787)
```

环境变量见 [`packages/api/.env.example`](packages/api/.env.example):数据库、Better Auth 密钥、SMTP、LLM 端点全部可选,缺省即走 fake/内存路径。

## 桌面端(Deno Desktop)

本仓库同时是一个 **Windows 桌面应用**:`packages/desktop/main.ts` 进程内跑同一套 Hono API,前端打进 CEF 窗口,数据用 **SQLite** 落盘在 `%APPDATA%/mbti-lover/mbti.db`,LLM 在 App 内的「设置」页配置(OpenAI 兼容端点)。

前置:[Deno](https://deno.com/)(含 `deno desktop` 子命令)、**Node ≥ 22.5**(`node:sqlite`,开发机用 Node 24)。

```bash
pnpm desktop:dev        # 开发:起 CEF 窗口(先 build web)
pnpm desktop:build      # 绿色版文件夹 dist/MBTI-Lover/
pnpm desktop:msi        # MSI 安装包 dist/MBTI-Lover.msi
pnpm desktop:portable   # 免安装 zip(launcher + 文件夹打包)
```

应用图标在 `packages/desktop/assets/`(源图 `icon-source.png` → `IconMaker.cs` 生成 `icon.ico` 与多尺寸 PNG;`deno.json` 的 `app.icons.windows` 引用)。可选的安装器 `MBTI-Lover-Setup.exe` 由 [Inno Setup](https://jrsoftware.org/isinfo.php) 编译 `packages/desktop/installer/MBTI-Lover.iss`(脚本路径相对仓库根,clone 后即可用)。

## 质量门禁(Harness)

```bash
pnpm typecheck    # 全仓类型检查
pnpm test         # 全仓单测(Vitest)
pnpm dep-check    # 架构边界检查(dependency-cruiser,阻止跨层非法 import)
pnpm knip         # 死代码 / 无用依赖
pnpm cpd          # 重复代码(jscpd)
pnpm check        # Biome lint + format
```

提交前 husky 会自动跑这套门禁;CI 同样执行。约定详见 [CLAUDE.md](CLAUDE.md)、[contributing/architecture.md](contributing/architecture.md)、[contributing/testing.md](contributing/testing.md)。

## 部署

自托管于 VPS:`packages/api/Dockerfile` 构建独立 API 镜像;`deploy/nginx/` 提供 nginx 反代示例(SPA 静态资源 + `/api` 反代到容器,SSE 流式透传)。配置里的域名等占位符请换成你自己的。

## 许可

[MIT](LICENSE)

---

## English

A MBTI-based dating-companion app. A user records their own MBTI plus one or more **attraction targets** (each manually tagged with an MBTI). For each target the app produces a **compatibility report** — the initial version of an evolving **relationship profile** — and a per-target **companion chat** (passive Q&A) whose accumulated **memory** keeps refreshing that profile. Relationship stage is **implicit**: it lives in the conversation and memory, not a manual toggle.

- pnpm monorepo, all TypeScript.
- **Provider-agnostic**: the LLM is called over an OpenAI-compatible interface; DB / LLM / auth / email all sit behind swappable adapters (ports & adapters). Switching a provider means rewriting one adapter.
- **Backend-first**: build the API, expose it through the typed `@mbti/client` SDK; integration tests and the web frontend consume that same client.
- **Portable runtime**: runs on plain Node (Hono + `@hono/node-server`), self-hosted on a VPS reachable from mainland China — **not** Cloudflare's edge, and no vendor lock-in.

### Layout

| Package | Role |
|---|---|
| `packages/api` | Hono API (Node runtime) — all business logic, ports-&-adapters layering (`domain` / `services` / `adapters` / `routes` / `prompts`) |
| `packages/web` | React + Vite SPA — a thin shell over the client SDK |
| `packages/client` | Typed SDK (Hono RPC) for the API, shared by tests and the frontend |

Every external dependency under `packages/api/src/adapters` has a swappable implementation: `db` (Postgres / in-memory), `llm` (OpenAI-compatible / fake), `auth` (Better Auth / fake), `email` (SMTP / console). With no env vars set it falls back to in-memory + fake implementations, so it **runs locally without a database or an LLM provider**.

### Getting started

```bash
pnpm install      # install deps and set up git hooks
cp packages/api/.env.example packages/api/.env   # fill in as needed; leave blank for in-memory + fake adapters
pnpm dev          # run all packages in parallel (web: 5173, api: 8787)
```

See [`packages/api/.env.example`](packages/api/.env.example): database, Better Auth secret, SMTP, and LLM endpoint are all optional and default to the fake/in-memory path.

### Quality gates (Harness)

```bash
pnpm typecheck    # whole-repo type check
pnpm test         # whole-repo unit tests (Vitest)
pnpm dep-check    # architecture-boundary check (dependency-cruiser)
pnpm knip         # dead code / unused dependencies
pnpm cpd          # duplicate code (jscpd)
pnpm check        # Biome lint + format
```

husky runs these on pre-commit; CI runs them too. See [CLAUDE.md](CLAUDE.md), [contributing/architecture.md](contributing/architecture.md), and [contributing/testing.md](contributing/testing.md).

### Deployment

Self-hosted on a VPS: `packages/api/Dockerfile` builds a standalone API image; `deploy/nginx/` has an example nginx reverse proxy (SPA static assets + `/api` proxied to the container, with SSE streaming passed through). Replace the placeholder domain in the config with your own.

### License

[MIT](LICENSE)

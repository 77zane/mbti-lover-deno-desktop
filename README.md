# MBTI 恋爱大师 · MBTI Lover

> 基于 MBTI 的恋爱陪伴桌面应用 · A MBTI-based dating-companion desktop app
>
> 简体中文 | [English](#english)

一个 pnpm + TypeScript monorepo:同一套 Hono API 既给网页版用,也进程内嵌进 **Deno 桌面应用**(CEF 窗口 + 本地 SQLite)。LLM、数据库、认证、邮件全部位于可替换的适配器(ports & adapters)之后。

---

## 这是什么

用户记录自己的 MBTI 与一个或多个**心动对象**(各自手动标注 MBTI),应用为每个对象生成一份**契合度报告**——它是一份会随对话演化的**关系画像**的初始版本——并提供一对一的**陪伴聊天**(被动问答),聊天沉淀的**记忆**会持续刷新这份画像。关系阶段是**隐式**的,藏在对话与记忆里,而非手动开关。

- **Provider-agnostic**:LLM 走 OpenAI 兼容接口;数据库 / LLM / 认证 / 邮件全部位于可替换适配器之后,换供应商 = 重写一个适配器。
- **Backend-first**:先建 API,通过 typed `@mbti/client` SDK 暴露;集成测试与前端共用同一个 client(类型从服务端流出,无 codegen)。
- **双形态**:既能作为网页 + Node API 自托管于 VPS,也能打包成 Windows 桌面应用(SQLite 本地落盘、App 内设置页配置 LLM)。
- **工具强制的边界**:`dependency-cruiser` 阻止跨层非法 import;完整 Harness(typecheck / dep-check / knip / jscpd / biome / 测试)在 pre-commit 与 CI 中执行。

## 目录结构

| 包 | 说明 |
|---|---|
| `packages/api` | Hono API(Node 运行时)——全部业务逻辑,ports & adapters 分层(`domain` / `services` / `adapters` / `routes` / `prompts`) |
| `packages/web` | React + Vite SPA —— client SDK 之上的"一层皮" |
| `packages/client` | API 的 typed SDK(Hono RPC),测试与前端共用 |
| `packages/desktop` | Deno 桌面入口:进程内跑同一套 API + 静态托管 web,数据用 SQLite |

`packages/api/src/adapters` 下每个外部依赖都有可替换实现:`db`(Postgres / SQLite / 内存)、`llm`(OpenAI 兼容 / 可配置 / fake)、`auth`(Better Auth / fake)、`email`(SMTP / console)。未配置环境变量时自动回退到内存 + fake,**无需数据库与 LLM 即可本地起跑**。

## 快速开始(网页 + API)

前置:**Node ≥ 22.5**(建议 24)、**pnpm 9**。

```bash
pnpm install      # 安装依赖并装好 git hooks
cp packages/api/.env.example packages/api/.env   # 按需填写;留空则用内存 + fake 适配器
pnpm dev          # 并行启动各包(web: 5173,api: 8787)
```

环境变量见 [`packages/api/.env.example`](packages/api/.env.example):数据库、Better Auth 密钥、SMTP、LLM 端点全部可选,缺省即走 fake/内存路径。

## 桌面端(Deno Desktop)

本仓库同时是一个 **Windows 桌面应用**:`packages/desktop/main.ts` 进程内跑同一套 Hono API,前端打进 CEF 窗口,数据用 **SQLite** 落盘在 `%APPDATA%/mbti-lover/mbti.db`,LLM 在 App 内的「设置」页配置(OpenAI 兼容端点)。

前置:[Deno](https://deno.com/)(含 `deno desktop` 子命令)、Node ≥ 22.5。

```bash
pnpm desktop:dev        # 开发:起 CEF 窗口(先 build web)
pnpm desktop:build      # 绿色版文件夹 dist/MBTI-Lover/
pnpm desktop:msi        # MSI 安装包 dist/MBTI-Lover.msi
pnpm desktop:portable   # 免安装 zip(launcher + 文件夹打包)
```

应用图标在 `packages/desktop/assets/`(源图 `icon-source.png` → `IconMaker.cs` 生成 `icon.ico` 与多尺寸 PNG;`deno.json` 的 `app.icons.windows` 引用)。可选的安装器 `MBTI-Lover-Setup.exe` 由 [Inno Setup](https://jrsoftware.org/isinfo.php) 编译 `packages/desktop/installer/MBTI-Lover.iss`(脚本路径相对仓库根,clone 后即可用)。预编译好的安装包见本仓库 [Releases](../../releases)。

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

## 部署(网页版)

自托管于 VPS:`packages/api/Dockerfile` 构建独立 API 镜像;`deploy/nginx/` 提供 nginx 反代示例(SPA 静态资源 + `/api` 反代到容器,SSE 流式透传)。配置里的域名等占位符请换成你自己的。

## 许可

[MIT](LICENSE)

---

<a id="english"></a>

# English

> A MBTI-based dating-companion desktop app.
>
> [简体中文](#mbti-恋爱大师--mbti-lover) | English

A pnpm + TypeScript monorepo: one Hono API powers both a web build and a **Deno desktop app** (CEF window + local SQLite), running in-process. The LLM, database, auth, and email all sit behind swappable adapters (ports & adapters).

## What this is

A user records their own MBTI plus one or more **attraction targets** (each manually tagged with an MBTI). For each target the app produces a **compatibility report** — the initial version of an evolving **relationship profile** — and a per-target **companion chat** (passive Q&A) whose accumulated **memory** keeps refreshing that profile. Relationship stage is **implicit**: it lives in the conversation and memory, not a manual toggle.

- **Provider-agnostic**: the LLM is called over an OpenAI-compatible interface; DB / LLM / auth / email all sit behind swappable adapters. Switching a provider means rewriting one adapter.
- **Backend-first**: build the API, expose it through the typed `@mbti/client` SDK; integration tests and the web frontend consume that same client (types flow from the server, no codegen).
- **Two form factors**: self-host the web + Node API on a VPS, or package a Windows desktop app (SQLite on disk, LLM configured from an in-app settings page).
- **Tooling-enforced boundaries**: `dependency-cruiser` blocks illegal cross-layer imports; the full Harness (typecheck / dep-check / knip / jscpd / biome / tests) runs in pre-commit and CI.

## Layout

| Package | Role |
|---|---|
| `packages/api` | Hono API (Node runtime) — all business logic, ports-&-adapters layering (`domain` / `services` / `adapters` / `routes` / `prompts`) |
| `packages/web` | React + Vite SPA — a thin shell over the client SDK |
| `packages/client` | Typed SDK (Hono RPC) for the API, shared by tests and the frontend |
| `packages/desktop` | Deno desktop entry: runs the same API in-process + serves the web build, persists to SQLite |

Every external dependency under `packages/api/src/adapters` has a swappable implementation: `db` (Postgres / SQLite / in-memory), `llm` (OpenAI-compatible / configurable / fake), `auth` (Better Auth / fake), `email` (SMTP / console). With no env vars set it falls back to in-memory + fake, so it **runs locally without a database or an LLM provider**.

## Getting started (web + API)

Prerequisites: **Node ≥ 22.5** (24 recommended), **pnpm 9**.

```bash
pnpm install      # install deps and set up git hooks
cp packages/api/.env.example packages/api/.env   # fill in as needed; leave blank for in-memory + fake adapters
pnpm dev          # run all packages in parallel (web: 5173, api: 8787)
```

See [`packages/api/.env.example`](packages/api/.env.example): database, Better Auth secret, SMTP, and LLM endpoint are all optional and default to the fake/in-memory path.

## Desktop (Deno Desktop)

This repo is also a **Windows desktop app**: `packages/desktop/main.ts` runs the same Hono API in-process, serves the frontend into a CEF window, persists to **SQLite** at `%APPDATA%/mbti-lover/mbti.db`, and configures the LLM (an OpenAI-compatible endpoint) from the in-app Settings page.

Prerequisites: [Deno](https://deno.com/) (with the `deno desktop` subcommand), Node ≥ 22.5.

```bash
pnpm desktop:dev        # dev: open the CEF window (builds web first)
pnpm desktop:build      # portable folder dist/MBTI-Lover/
pnpm desktop:msi        # MSI installer dist/MBTI-Lover.msi
pnpm desktop:portable   # no-install zip (launcher + folder)
```

The app icon lives in `packages/desktop/assets/` (source `icon-source.png` → `IconMaker.cs` produces `icon.ico` + multi-size PNGs; referenced by `deno.json`'s `app.icons.windows`). The optional `MBTI-Lover-Setup.exe` installer is compiled from `packages/desktop/installer/MBTI-Lover.iss` with [Inno Setup](https://jrsoftware.org/isinfo.php) (paths are relative to the repo root, so it builds after a fresh clone). Prebuilt installers are on the [Releases](../../releases) page.

## Quality gates (Harness)

```bash
pnpm typecheck    # whole-repo type check
pnpm test         # whole-repo unit tests (Vitest)
pnpm dep-check    # architecture-boundary check (dependency-cruiser)
pnpm knip         # dead code / unused dependencies
pnpm cpd          # duplicate code (jscpd)
pnpm check        # Biome lint + format
```

husky runs these on pre-commit; CI runs them too. See [CLAUDE.md](CLAUDE.md), [contributing/architecture.md](contributing/architecture.md), and [contributing/testing.md](contributing/testing.md).

## Deployment (web)

Self-hosted on a VPS: `packages/api/Dockerfile` builds a standalone API image; `deploy/nginx/` has an example nginx reverse proxy (SPA static assets + `/api` proxied to the container, with SSE streaming passed through). Replace the placeholder domain in the config with your own.

## License

[MIT](LICENSE)

# MBTI Lover Deno Desktop Handoff

## Project Root

The active development directory is:

```text
C:\Users\Administrator\Desktop\77home\mbti-lover-deno-desktop
```

The previous project directory was used as a source/reference only:

```text
C:\Users\Administrator\Desktop\77home\mbti-lover
```

All future source edits, builds, tests, and packaging should happen in `mbti-lover-deno-desktop`.

## Current State

This repository now contains the copied MBTI Lover monorepo source plus a Deno Desktop MVP layer.

Workspace packages:

- `packages/api`: Hono API, domain services, repositories, auth adapters.
- `packages/client`: typed API client used by the web frontend.
- `packages/web`: React/Vite frontend.
- `packages/desktop`: Deno Desktop entrypoint, launcher scripts, packaging helpers.

Current desktop behavior:

- Uses Deno Desktop with the `cef` backend.
- Serves the built React frontend from `packages/web/dist`.
- Runs the Hono API inside the desktop runtime.
- Uses in-memory repositories.
- Uses `FakeLLM`.
- Uses `FakeAuth` with desktop fake auth routes enabled.
- The desktop app currently starts as already authenticated and lands on `/onboarding` if the profile MBTI is missing.

## Important Files

Desktop config:

```text
deno.json
```

Desktop entrypoint:

```text
packages/desktop/main.ts
```

Windows launcher source and scripts:

```text
packages/desktop/launcher/MBTILoverLauncher.cs
packages/desktop/launcher/build-launcher.ps1
packages/desktop/launcher/build-portable.ps1
packages/desktop/run-deno-desktop.ps1
```

Fake auth adapter:

```text
packages/api/src/adapters/auth/fake-auth.ts
```

Current packaged artifacts:

```text
dist/MBTI-Lover/MBTI-Lover.exe
dist/MBTI-Lover.msi
```

## Commands

Install dependencies:

```powershell
pnpm install
```

Typecheck:

```powershell
pnpm -r typecheck
```

Test:

```powershell
pnpm -r test
```

Deno check for desktop entry:

```powershell
C:\Users\Administrator\.deno\bin\deno.exe check --sloppy-imports packages/desktop/main.ts
```

Build web only:

```powershell
pnpm build:web
```

Build Deno Desktop bundle:

```powershell
pnpm desktop:build
```

Build the Windows `.exe` launcher after bundle build:

```powershell
pnpm desktop:launcher
```

Build MSI installer:

```powershell
pnpm desktop:msi
```

Dev run:

```powershell
pnpm desktop:dev
```

## Current Login / Mock User

This is not connected to the remote production auth server.

The desktop MVP uses fake local auth:

```text
Email: demo@mbti.local
Password: anything
```

In practice, the fake auth accepts any email and any password. It returns a local demo session.

The fake auth route subset currently supports the frontend calls needed for MVP:

- `/api/auth/get-session`
- `/api/auth/sign-in/email`
- `/api/auth/sign-up/email`
- `/api/auth/sign-out`
- simple success responses for verification/reset endpoints

The desktop dependency injection is in `packages/desktop/main.ts`:

```ts
auth: new FakeAuth({ userId: "desktop-dev" }, undefined, { enableAuthRoutes: true })
```

Regular tests still use `FakeAuth` without `enableAuthRoutes`, preserving the old test expectation that fake auth normally does not implement real sign-in.

## Verification Already Performed

All of these were run from:

```text
C:\Users\Administrator\Desktop\77home\mbti-lover-deno-desktop
```

Passing:

```powershell
pnpm -r typecheck
pnpm -r test
C:\Users\Administrator\.deno\bin\deno.exe check --sloppy-imports packages/desktop/main.ts
pnpm desktop:build
pnpm desktop:launcher
pnpm desktop:msi
```

Runtime verification:

- Started `dist/MBTI-Lover/laufey.exe --runtime MBTI-Lover.dll`.
- The desktop runtime stayed alive.
- Runtime self-check printed a rendered page URL and DOM.
- Verified it renders to `/onboarding`.
- The page contains "选择你的 MBTI" and the MBTI selection UI.

Note: console logs may show Chinese text as mojibake because of Windows console encoding, but the DOM is present and rendered.

## Why CEF Backend Is Used

Initial Windows bundle used the default `webview` backend and produced a white/frozen window. Runtime logs showed:

```text
Failed to create WebView2 environment
```

The Deno Desktop backend was changed to `cef` in `deno.json`:

```json
"backend": "cef"
```

Desktop commands also pass:

```text
--backend cef
```

The CEF bundle is much larger, but it avoids relying on the local system WebView2 environment.

## Deno Compatibility Notes

This repository uses Vite/TypeScript bundler-style imports, often without explicit `.ts` suffixes. Deno native resolution complains unless this compatibility flag is used:

```text
--sloppy-imports
```

The desktop scripts currently use `--sloppy-imports`.

Long-term cleanup would be to normalize imports for Deno compatibility, but that is not done yet.

## Packaging Notes

Deno Desktop on Windows does not currently produce a single standalone application file in the way users might expect.

For a runnable directory bundle:

```text
dist/MBTI-Lover/
```

Important files include:

- `MBTI-Lover.exe`: small custom C# launcher.
- `MBTI-Lover.dll`: Deno runtime bundle.
- `laufey.exe`: CEF backend runner.
- CEF runtime files such as `libcef.dll`, `resources.pak`, `locales`, etc.

The `.exe` must stay in the same directory as the runtime files.

For installation/distribution:

```text
dist/MBTI-Lover.msi
```

MSI was generated successfully and is currently about 275 MB.

## Known Issues / Risks

1. The app is still MVP-level desktop integration.
   - Auth is mocked.
   - Data is in-memory.
   - LLM is fake.
   - App state is not persisted across launches.

2. It currently starts with a fake session.
   - This means the user may land directly on onboarding instead of login.
   - If testing login specifically, make `FakeAuth` session-null or adjust session behavior.

3. The bundle is large.
   - CEF runtime is large.
   - Deno currently embeds dependencies and source needed for the runtime.

4. Some source files show mojibake in comments/text when read in PowerShell output.
   - Browser DOM snapshots show the Chinese UI correctly.
   - Avoid unnecessary encoding churn unless doing a deliberate UTF-8 cleanup.

5. The `build-portable.ps1` single-file self-extracting EXE attempt exists but was not reliable with IExpress for this large bundle.
   - Prefer directory bundle or MSI.

6. `mbti-lover-deno-desktop` is not currently a Git repository unless the next agent initializes or connects one.
   - `git status` from this directory fails unless `.git` is added.

## Recommended Next Steps

1. Decide the real desktop auth strategy.
   - Option A: desktop frontend calls remote API directly.
   - Option B: desktop embeds API but uses remote Postgres/Better Auth/LLM.
   - Option C: desktop remains local-first with local persistence and local auth.

2. Add persistence.
   - Replace in-memory repositories with SQLite/Deno KV/local file storage.
   - Keep the repository interfaces so the domain layer does not change much.

3. Replace `FakeLLM`.
   - Read provider settings from local config or environment.
   - Use the existing OpenAI-compatible adapter where possible.

4. Improve startup route/session behavior.
   - For a demo app, auto-session is convenient.
   - For real login testing, start unauthenticated and let fake sign-in create a session.

5. Reduce package size if needed.
   - Investigate Deno Desktop include/exclude behavior.
   - Avoid embedding package-level `node_modules` if possible.
   - Keep CEF unless WebView2 install/runtime strategy is solved.

6. Add a repeatable smoke test.
   - Start desktop runtime.
   - Assert render-check sees expected route and DOM.
   - Optionally add browser-level checks against the Deno HTTP server.

## Handoff Summary

The project has been moved into the correct working directory and can be built there. The current desktop build is a CEF-based Deno Desktop MVP with mocked local auth/data/LLM. It can render the real React UI and reaches the MBTI onboarding page. The next agent should continue only in:

```text
C:\Users\Administrator\Desktop\77home\mbti-lover-deno-desktop
```


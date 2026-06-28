import { defineConfig } from "vitest/config";

// Unit tests for pure domain/service logic run in node.
// Infra-integration tests exercise the real adapters against a local Postgres
// (also plain node) — see contributing/testing.md.
export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    include: ["src/**/*.test.ts"],
    coverage: { provider: "v8", all: true, include: ["src/**"] },
  },
});

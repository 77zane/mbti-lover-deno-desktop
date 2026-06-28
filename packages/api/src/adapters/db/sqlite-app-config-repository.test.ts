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

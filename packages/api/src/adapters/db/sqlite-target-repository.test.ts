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

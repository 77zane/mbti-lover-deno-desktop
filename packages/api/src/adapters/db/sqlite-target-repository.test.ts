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

  it("cascades delete to child tables only when target exists", async () => {
    const db = openDatabase(dbPath);
    const repo = new SqliteTargetRepository(db);

    // Create target
    const created = await repo.create("u1", { nickname: "小明", mbti: "INTJ" });

    // Seed one row in each child table
    db.prepare(
      "INSERT INTO messages (id, target_id, role, content, created_at) VALUES (?, ?, ?, ?, ?)",
    ).run("m1", created.id, "user", "hi", new Date().toISOString());

    db.prepare(
      "INSERT INTO target_memory (target_id, summary, summary_through, mbti_notice) VALUES (?, NULL, NULL, NULL)",
    ).run(created.id);

    db.prepare("INSERT INTO target_reports (target_id, content, created_at) VALUES (?, ?, ?)").run(
      created.id,
      "r",
      new Date().toISOString(),
    );

    // Verify rows exist
    expect(
      db.prepare("SELECT COUNT(*) AS n FROM messages WHERE target_id = ?").get(created.id),
    ).toEqual({ n: 1 });
    expect(
      db.prepare("SELECT COUNT(*) AS n FROM target_memory WHERE target_id = ?").get(created.id),
    ).toEqual({ n: 1 });
    expect(
      db.prepare("SELECT COUNT(*) AS n FROM target_reports WHERE target_id = ?").get(created.id),
    ).toEqual({ n: 1 });

    // Remove the target
    expect(await repo.remove("u1", created.id)).toBe(true);

    // Verify cascade deleted child rows
    expect(
      db.prepare("SELECT COUNT(*) AS n FROM messages WHERE target_id = ?").get(created.id),
    ).toEqual({ n: 0 });
    expect(
      db.prepare("SELECT COUNT(*) AS n FROM target_memory WHERE target_id = ?").get(created.id),
    ).toEqual({ n: 0 });
    expect(
      db.prepare("SELECT COUNT(*) AS n FROM target_reports WHERE target_id = ?").get(created.id),
    ).toEqual({ n: 0 });

    db.close();
  });

  it("returns false when removing non-existent target", async () => {
    const db = openDatabase(dbPath);
    const repo = new SqliteTargetRepository(db);

    expect(await repo.remove("u1", "does-not-exist")).toBe(false);

    db.close();
  });
});

import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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
    vi.useFakeTimers();
    try {
      const db = openDatabase(dbPath);
      const repo = new SqliteTargetReportRepository(db);
      vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
      await repo.save("t1", "v1");
      const first = await repo.get("t1");
      vi.setSystemTime(new Date("2026-02-02T00:00:00.000Z"));
      await repo.save("t1", "v2");
      const second = await repo.get("t1");
      expect(second?.content).toBe("v2");
      expect(second?.createdAt).toBe(first?.createdAt);
      expect(second?.createdAt).toBe("2026-01-01T00:00:00.000Z");
      await repo.remove("t1");
      expect(await repo.get("t1")).toBeNull();
      db.close();
    } finally {
      vi.useRealTimers();
    }
  });
});

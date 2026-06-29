import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { openDatabase } from "./sqlite";
import { SqliteUserProfileRepository } from "./sqlite-user-profile-repository";

let dir: string;
let dbPath: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "mbti-sqlite-"));
  dbPath = join(dir, "test.db");
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("SqliteUserProfileRepository", () => {
  it("returns null before a profile is set", async () => {
    const db = openDatabase(dbPath);
    expect(await new SqliteUserProfileRepository(db).get("u1")).toBeNull();
    db.close();
  });

  it("upserts and reads back the profile, scoped per user, surviving a reopen", async () => {
    const db1 = openDatabase(dbPath);
    const repo1 = new SqliteUserProfileRepository(db1);
    expect(await repo1.upsert("u1", { name: "小明", mbti: "ENFP" })).toEqual({
      name: "小明",
      mbti: "ENFP",
    });
    expect(await repo1.get("u2")).toBeNull(); // scoped per user
    db1.close();

    const db2 = openDatabase(dbPath);
    const repo2 = new SqliteUserProfileRepository(db2);
    expect(await repo2.get("u1")).toEqual({ name: "小明", mbti: "ENFP" });

    // upsert overwrites the existing row (one per user), including the name
    expect(await repo2.upsert("u1", { name: "阿强", mbti: "INTJ" })).toEqual({
      name: "阿强",
      mbti: "INTJ",
    });
    expect(await repo2.get("u1")).toEqual({ name: "阿强", mbti: "INTJ" });
    db2.close();
  });
});

import { boolean, index, pgTable, text, timestamp } from "drizzle-orm/pg-core";

/**
 * Drizzle (Postgres) schema. The `user`/`session`/`account`/`verification` tables
 * mirror Better Auth's core schema (v1.6) — we own the migration, and pass these
 * table objects to Better Auth's Drizzle adapter in the auth wiring (Phase 2b-2).
 * `targets` is ours; everything hangs off `user.id`.
 */
const ts = { mode: "date", withTimezone: true } as const;

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: timestamp("created_at", ts).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", ts).notNull().defaultNow(),
});

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", ts).notNull(),
    token: text("token").notNull().unique(),
    createdAt: timestamp("created_at", ts).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", ts).notNull().defaultNow(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_user_id_idx").on(t.userId)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", ts),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", ts),
    scope: text("scope"),
    password: text("password"),
    createdAt: timestamp("created_at", ts).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", ts).notNull().defaultNow(),
  },
  (t) => [index("account_user_id_idx").on(t.userId)],
);

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", ts).notNull(),
  createdAt: timestamp("created_at", ts).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", ts).notNull().defaultNow(),
});

export const userProfile = pgTable("user_profile", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  name: text("name"),
  mbti: text("mbti"),
  updatedAt: timestamp("updated_at", ts).notNull().defaultNow(),
});

export const targets = pgTable(
  "targets",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    nickname: text("nickname").notNull(),
    mbti: text("mbti").notNull(),
    stage: text("stage").notNull().default("acquaintance"),
    createdAt: timestamp("created_at", ts).notNull().defaultNow(),
  },
  (t) => [index("targets_user_id_idx").on(t.userId)],
);

export const targetReport = pgTable("target_report", {
  targetId: text("target_id")
    .primaryKey()
    .references(() => targets.id, { onDelete: "cascade" }),
  content: text("content").notNull(),
  createdAt: timestamp("created_at", ts).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", ts).notNull().defaultNow(),
});

export const targetMemory = pgTable("target_memory", {
  targetId: text("target_id")
    .primaryKey()
    .references(() => targets.id, { onDelete: "cascade" }),
  summary: text("summary"),
  summaryThrough: timestamp("summary_through", ts),
  mbtiNotice: text("mbti_notice"),
  updatedAt: timestamp("updated_at", ts).notNull().defaultNow(),
});

export const messages = pgTable(
  "messages",
  {
    id: text("id").primaryKey(),
    targetId: text("target_id")
      .notNull()
      .references(() => targets.id, { onDelete: "cascade" }),
    role: text("role").notNull(),
    content: text("content").notNull(),
    createdAt: timestamp("created_at", ts).notNull().defaultNow(),
  },
  (t) => [index("messages_target_id_idx").on(t.targetId)],
);

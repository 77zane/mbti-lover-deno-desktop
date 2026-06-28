import { defineConfig } from "drizzle-kit";

// `drizzle-kit generate` diffs this schema into SQL migrations offline (no DB needed).
// `drizzle-kit migrate` applies them and reads DATABASE_URL from the environment.
export default defineConfig({
  schema: "./src/adapters/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
});

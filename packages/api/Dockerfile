# Standalone image for the API (self-contained: relative imports, no workspace deps).
FROM node:22-slim
WORKDIR /app

# Install deps first (better layer caching). No lockfile here → fresh resolve is fine
# for a leaf service; pin majors via package.json ranges.
COPY package.json ./
# --legacy-peer-deps: openai declares an optional peer on zod@3 but we use zod@4
# (pnpm tolerates this; npm's strict peer resolver does not).
RUN npm install --no-audit --no-fund --loglevel=error --legacy-peer-deps

COPY tsconfig.json drizzle.config.ts ./
COPY drizzle ./drizzle
COPY src ./src

EXPOSE 8787
# Apply migrations (idempotent) then start. DATABASE_URL etc. come from --env-file.
CMD ["sh", "-c", "npm run db:migrate && npm start"]

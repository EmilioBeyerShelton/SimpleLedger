// drizzle-kit config. Generates versioned SQL migration files from
// src/lib/db/drizzleSchema.ts into ./drizzle — the single migrations
// folder every platform's runner reads from (see
// src/lib/db/migrations/runner.ts and electron/main.cjs). Run
// `npx drizzle-kit generate` after changing drizzleSchema.ts; never hand-
// edit files under ./drizzle/ once generated.
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'sqlite',
  schema: './src/lib/db/drizzleSchema.ts',
  out: './drizzle'
});

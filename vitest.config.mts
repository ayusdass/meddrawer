import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
    // Next.js handles this import itself. Outside Next.js it always throws.
    alias: { "server-only": `${import.meta.dirname}/node_modules/server-only/empty.js` },
  },
  // tests/e2e belongs to Playwright.
  test: {
    include: ["tests/*.test.ts"],
    // Each file starts its own Postgres. More at once is slower, not faster.
    maxWorkers: 3,
    // The in-memory Postgres starts slowly on a busy machine.
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});

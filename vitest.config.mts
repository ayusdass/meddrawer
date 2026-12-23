import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { tsconfigPaths: true },
  // tests/e2e belongs to Playwright.
  test: { include: ["tests/*.test.ts"] },
});

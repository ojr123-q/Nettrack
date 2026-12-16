import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    // The database tests share one throwaway database, so run files one at a time.
    fileParallelism: false,
    testTimeout: 20_000,
  },
});

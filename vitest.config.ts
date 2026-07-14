import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
import path from "node:path";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)));

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    include: ["tests/**/*.test.ts", "tests/contract/**/*.test.ts", "tests/integration/**/*.test.ts", "tests/unit/**/*.test.ts", "packages/**/tests/**/*.test.ts", "engines/**/tests/**/*.test.ts", "apps/**/tests/**/*.test.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
      include: ["packages/**/*.ts", "engines/**/*.ts"],
    },
  },
  resolve: {
    alias: {
      "@enaltrading/database": path.resolve(rootDir, "packages/database/src/index.ts"),
      "@enaltrading/config": path.resolve(rootDir, "packages/config/src/index.ts"),
      "@enaltrading/logger": path.resolve(rootDir, "packages/logger/src/index.ts"),
      "@enaltrading/types": path.resolve(rootDir, "packages/types/src/index.ts"),
      "@enaltrading/persistence": path.resolve(rootDir, "packages/persistence/src/index.ts"),
      "@enaltrading/observability": path.resolve(rootDir, "packages/observability/src/index.ts"),
      "@enaltrading/testing": path.resolve(rootDir, "packages/testing/src/index.ts"),
      "@enaltrading/sdk": path.resolve(rootDir, "packages/sdk/src/index.ts"),
      "@enaltrading/ui": path.resolve(rootDir, "packages/ui/src/index.ts"),
      "@enaltrading/engines/execution-engine": path.resolve(rootDir, "engines/execution-engine/src/index.ts"),
      "@enaltrading/engines/orchestrator-engine": path.resolve(rootDir, "engines/orchestrator-engine/src/index.ts"),
      "@enaltrading/engines/risk-engine": path.resolve(rootDir, "engines/risk-engine/src/index.ts"),
    },
  },
});

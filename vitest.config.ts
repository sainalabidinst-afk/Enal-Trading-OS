import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
import path from "node:path";

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)));

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    include: ["tests/**/*.test.ts", "tests/contract/**/*.test.ts", "tests/integration/**/*.test.ts", "tests/unit/**/*.test.ts", "packages/**/src/**/*.test.ts"],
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
      "@enaltrading/event-infrastructure": path.resolve(rootDir, "packages/event-infrastructure/src/index.ts"),
      "@enaltrading/feature-store": path.resolve(rootDir, "packages/feature-store/src/index.ts"),
      "@enaltrading/market-pipeline": path.resolve(rootDir, "packages/market-pipeline/src/index.ts"),
      "@enaltrading/confluence-engine": path.resolve(rootDir, "packages/confluence-engine/src/index.ts"),
      "@enaltrading/decision-engine": path.resolve(rootDir, "packages/decision-engine/src/index.ts"),
      "@enaltrading/market-intelligence": path.resolve(rootDir, "packages/market-intelligence/src/index.ts"),
      "@enaltrading/strategy-runtime": path.resolve(rootDir, "packages/strategy-runtime/src/index.ts"),
      "@enaltrading/orchestrator-engine": path.resolve(rootDir, "packages/orchestrator-engine/src/index.ts"),
      "@enaltrading/engines/execution-engine": path.resolve(rootDir, "engines/execution-engine/src/index.ts"),
      "@enaltrading/engines/risk-engine": path.resolve(rootDir, "engines/risk-engine/src/index.ts"),
    },
  },
});

import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    include: ["src/tests/**/*.test.ts", "src/tests/contract/**/*.test.ts", "src/tests/integration/**/*.test.ts", "src/tests/unit/**/*.test.ts"],
  },
});

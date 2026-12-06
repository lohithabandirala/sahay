import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  oxc: { jsx: { runtime: "automatic" } },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts", "tests/**/*.test.tsx"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json-summary"],
      include: [
        "src/domain/**/*.ts",
        "src/security/**/*.ts",
        "src/services/**/*.ts",
        "src/features/**/*.ts",
        "src/utils/**/*.ts",
        "src/components/**/*.tsx",
      ],
      exclude: ["src/**/*.d.ts"],
      thresholds: {
        lines: 85,
        statements: 85,
        functions: 80,
        branches: 75,
        "src/domain/**": { lines: 95, statements: 95 },
        "src/security/**": { lines: 95, statements: 95 },
      },
    },
  },
});

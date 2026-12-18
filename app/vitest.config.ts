import { defineConfig } from "vitest/config";

// The trace screen (trace-screen-ui/, #46) has its own package and tests: npm --prefix trace-screen-ui test.
export default defineConfig({
  test: { exclude: ["**/node_modules/**", "trace-screen-ui/**"] },
});

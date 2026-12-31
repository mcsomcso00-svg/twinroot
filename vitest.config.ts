import { defineConfig } from 'vitest/config';

// Building a whole land takes a few seconds when several test files run at the same time.
export default defineConfig({
  define: { __BUILD__: '"test"' },
  test: { testTimeout: 40000 },
});

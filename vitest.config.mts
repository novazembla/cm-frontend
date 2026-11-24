import { fileURLToPath } from "node:url";
import { configDefaults, defineConfig } from "vitest/config";

const root = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  // the app's tsconfig keeps `jsx: "preserve"` for Next.js; tests compile JSX themselves
  esbuild: { jsx: "automatic" },
  resolve: {
    alias: [{ find: /^~\//, replacement: `${root}` }],
  },
  test: {
    environment: "jsdom",
    include: ["test/**/*.test.{ts,tsx}"],
    // Playwright-only directories: they hold *.spec.ts files and use another runner
    exclude: [...configDefaults.exclude, "test/browser/**", "test/e2e/**"],
    setupFiles: ["test/setup.ts"],
    // config/index.ts and the Apollo client read these at import time; loopback only, never contacted
    env: {
      NEXT_PUBLIC_API_URL: "http://127.0.0.1:9",
      NEXT_PUBLIC_MAP_JSON_URL: "http://127.0.0.1:9/map.json",
    },
    css: false,
  },
});

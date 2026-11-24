import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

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
    setupFiles: ["test/setup.ts"],
    // config/index.ts and the Apollo client read these at import time; loopback only, never contacted
    env: {
      NEXT_PUBLIC_API_URL: "http://127.0.0.1:9",
      NEXT_PUBLIC_MAP_JSON_URL: "http://127.0.0.1:9/map.json",
    },
    css: false,
  },
});

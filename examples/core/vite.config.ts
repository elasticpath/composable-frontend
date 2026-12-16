import { fileURLToPath } from "node:url";
import { defineConfig, defaultExclude } from "vitest/config";

export default defineConfig({
  esbuild: { jsx: "automatic" },
  resolve: {
    alias: { src: fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    exclude: ["e2e/**/*", ...defaultExclude],
    coverage: {
      provider: "istanbul",
    },
  },
});

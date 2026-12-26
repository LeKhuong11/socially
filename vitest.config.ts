import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    // Use the same empty server marker Next.js uses for server code.
    alias: { "server-only": "next/dist/compiled/server-only/empty.js" },
  },
  test: {
    include: ["src/**/*.test.ts"],
  },
});

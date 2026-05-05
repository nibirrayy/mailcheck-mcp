import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm", "cjs"],
  dts: true,
  clean: true,
  splitting: false,
  sourcemap: true,
  external: [
    "@modelcontextprotocol/server",
    "deep-email-validator",
    "hono",
    "@hono/node-server",
    "zod",
    "zod/v4",
  ],
  banner: { js: "#!/usr/bin/env node" },
});

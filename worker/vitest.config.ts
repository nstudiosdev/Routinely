import path from "node:path";
import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    // readD1Migrations() must run in Node.js (here, in the config), never in
    // test files — tests execute inside the Workers runtime where the plugin
    // package (miniflare/workerd) cannot load. The migrations are handed to
    // tests as a test-only binding instead.
    cloudflareTest(async () => {
      const migrations = await readD1Migrations(path.join(import.meta.dirname, "migrations"));

      return {
        wrangler: { configPath: "./wrangler.toml" },
        miniflare: {
          d1Databases: ["DB"],
          queueProducers: { SUMMARIZE_QUEUE: "summarize" },
          bindings: {
            TEST_MIGRATIONS: migrations,
            // Route tests exercise session issuance end-to-end under SELF;
            // production secrets come from .dev.vars / Cloudflare secrets.
            SESSION_SECRET: "route-test-session-secret-0123456789",
            GOOGLE_CLIENT_ID: "route-test-client.apps.googleusercontent.com",
          },
        },
      };
    }),
  ],
});

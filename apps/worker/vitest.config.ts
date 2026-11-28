// SPDX-FileCopyrightText: 2026 Sebastian Grundhöfer
// SPDX-License-Identifier: AGPL-3.0-or-later

import { cloudflareTest } from "@cloudflare/vitest-pool-workers";
import { defineConfig } from "vitest/config";

// The tests run inside real workerd, with the Durable Object and its SQLite. Storage isolation is per test FILE, so
// tests must not assume clean storage across the tests of one file.
export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: "./wrangler.jsonc" },
      // No binding of this Worker reaches the account; off all the same, so no test can ever open a session with it.
      remoteBindings: false,
      // The day's budget of teams (wrangler.jsonc sets it for the deployment). The tests make more teams than that,
      // so they run with a number of their own; budget.test.ts fills the count up to it where it tests the budget.
      miniflare: { bindings: { DAILY_TEAMS: "1000000" } },
    }),
  ],
  test: {
    include: ["test/**/*.test.ts"],
  },
});

// Playwright: Chromium only, against the built app (dist/) served by `vite preview`. Build first: pnpm build.
// The port is 4173 unless PW_PORT names another: other sessions on this machine run their own products' previews on
// 4173, and a taken port must never be freed by stopping somebody else's process (AGENTS.md).
import { defineConfig } from "@playwright/test";

const port = Number(process.env.PW_PORT ?? "4173");

export default defineConfig({
  testDir: "tests",
  fullyParallel: true,
  workers: process.env.CI ? 2 : undefined,
  reporter: [["list"]],
  timeout: 60_000,
  // a failed test leaves its trace in test-results/ (npx playwright show-trace <zip>)
  use: { baseURL: `http://127.0.0.1:${port}`, browserName: "chromium", trace: "retain-on-failure" },
  webServer: {
    command: `pnpm exec vite preview --port ${port} --strictPort --host 127.0.0.1`,
    url: `http://127.0.0.1:${port}`,
    // with CI=1 a busy port fails the run instead of testing whatever answers there
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});

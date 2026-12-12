import { defineConfig } from "@playwright/test";

const PORT = 3100;

export default defineConfig({
  testDir: "e2e",
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    trace: "off",
    // Use a Chromium already on the machine instead of downloading one.
    launchOptions: { executablePath: process.env.PW_CHROMIUM_PATH || undefined },
  },
  webServer: {
    // Production build against a throwaway database.
    command: `rm -rf data/e2e && npx next start -p ${PORT} -H 127.0.0.1`,
    url: `http://127.0.0.1:${PORT}/events`,
    env: { PGLITE_DIR: "data/e2e", DATABASE_URL: "" },
    reuseExistingServer: false,
    timeout: 60_000,
  },
});

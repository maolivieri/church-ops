import { defineConfig } from "@playwright/test";

const PORT = 3100;
const LEADER = "lider@example.test";
const MAIL_FILE = "data/e2e/last-link.txt";
process.env.E2E_MAIL_FILE = MAIL_FILE;
process.env.E2E_LEADER = LEADER;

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
    // The fictitious leader is the only one who can sign in.
    command: `rm -rf data/e2e && npx tsx scripts/add-leader.ts ${LEADER} && npx next start -p ${PORT} -H 127.0.0.1`,
    url: `http://127.0.0.1:${PORT}/events`,
    env: {
      PGLITE_DIR: "data/e2e",
      DATABASE_URL: "",
      // `next start` is production; allow PGlite there. Never set on Vercel.
      DB_MODE: "local",
      APP_URL: `http://127.0.0.1:${PORT}`,
      MAIL_MODE: "log",
      DEV_MAIL_FILE: MAIL_FILE,
      RESEND_API_KEY: "",
    },
    reuseExistingServer: false,
    timeout: 60_000,
  },
});

import { describe, expect, it } from "vitest";
import { chooseDb } from "../src/db/client";

describe("which database the app opens", () => {
  it("refuses to start in production without DATABASE_URL", () => {
    expect(() => chooseDb({ NODE_ENV: "production" })).toThrow("DATABASE_URL is not set");
    expect(() => chooseDb({ NODE_ENV: "production", DATABASE_URL: "" })).toThrow(
      "DATABASE_URL is not set",
    );
  });

  it("uses Postgres when DATABASE_URL is set", () => {
    const url = "postgres://user:pass@db.example.test:6543/postgres";
    expect(chooseDb({ NODE_ENV: "production", DATABASE_URL: url })).toEqual({
      kind: "postgres",
      url,
    });
  });

  it("uses PGlite in development and tests without DATABASE_URL", () => {
    expect(chooseDb({ NODE_ENV: "development" })).toEqual({ kind: "pglite" });
    expect(chooseDb({ NODE_ENV: "test" })).toEqual({ kind: "pglite" });
    expect(chooseDb({})).toEqual({ kind: "pglite" });
  });

  it("allows PGlite in production only with DB_MODE=local", () => {
    expect(chooseDb({ NODE_ENV: "production", DB_MODE: "local" })).toEqual({ kind: "pglite" });
    expect(() => chooseDb({ NODE_ENV: "production", DB_MODE: "other" })).toThrow();
  });
});

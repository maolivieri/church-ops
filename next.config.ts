import type { NextConfig } from "next";

const config: NextConfig = {
  // Native/WASM database drivers stay outside the server bundle.
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
};

export default config;

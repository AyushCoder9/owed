import type { NextConfig } from "next";

const config: NextConfig = {
  transpilePackages: ["@owed/ai", "@owed/core", "@owed/rules", "@owed/samples", "@owed/db"],
  serverExternalPackages: ["@electric-sql/pglite"],
  poweredByHeader: false,
  reactStrictMode: true,
};
export default config;

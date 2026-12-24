import { join } from "node:path";
import type { NextConfig } from "next";

// Next.js and the theme styles need inline script and style. Everything else is limited to our own address.
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'",
  "worker-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self'",
  "connect-src 'self' blob: data:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");
const dev = process.env.NODE_ENV === "development";

const config: NextConfig = {
  transpilePackages: ["@owed/ai", "@owed/core", "@owed/rules", "@owed/samples", "@owed/db", "@owed/search"],
  serverExternalPackages: ["@electric-sql/pglite", "@electric-sql/pglite-pgvector", "pg", "web-push"],
  // The search reads the stored texts and its word vectors from disk, which the build can't see by itself.
  outputFileTracingRoot: join(import.meta.dirname, "../.."),
  outputFileTracingIncludes: {
    "/api/search": ["../../packages/search/model/*", "../../packages/rules/sources/*"],
    "/api/company": ["../../packages/search/model/*", "../../packages/rules/sources/*"],
  },
  poweredByHeader: false,
  reactStrictMode: true,
  headers: async () => [
    {
      source: "/:path*",
      headers: [
        ...(dev ? [] : [{ key: "Content-Security-Policy", value: csp }]),
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=()" },
        { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
      ],
    },
    // The image library in the reading worker builds functions as it runs. Only that worker may, and it can load nothing from outside.
    {
      source: "/vendor/ocr-worker.js",
      headers: [
        {
          key: "Content-Security-Policy",
          value:
            "default-src 'none'; script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval' blob:; connect-src 'self' data:",
        },
      ],
    },
    {
      source: "/(vendor|ocr)/:path*",
      headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }],
    },
    { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
  ],
};
export default config;

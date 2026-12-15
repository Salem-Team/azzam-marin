import type { NextConfig } from "next";

const liveLocal = process.env.AZZAM_LIVE === "1";

const nextConfig: NextConfig = {
  // Offline Windows install (CR-LOCAL-DB-01): self-contained server.js bundle.
  ...(process.env.AZZAM_STANDALONE === "1"
    ? {
        output: "standalone" as const,
        // No sharp binary for Windows in a bundle built on macOS; serve images as-is on the local install.
        images: { unoptimized: true },
        // The DB path is resolved at runtime; keep the client's data and repo files out of the bundle.
        outputFileTracingExcludes: {
          "/*": ["./data/**/*", "./dist/**/*", "./.claude/**/*", "./docs/**/*", "./src/**/*", "./scripts/**/*", "./prisma/**/*", "./*.md", "./*.json", "./*.mjs", "./*.ts", "./*.tsbuildinfo"],
        },
      }
    : {}),
  // Browser automation / CDP often hits 127.0.0.1 while `next dev` binds localhost.
  allowedDevOrigins: ["127.0.0.1", "localhost"],
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  ...(liveLocal
    ? {
        async headers() {
          return [
            {
              source: "/:path*",
              headers: [
                {
                  key: "Cache-Control",
                  value: "no-store, no-cache, must-revalidate, max-age=0",
                },
                { key: "Pragma", value: "no-cache" },
              ],
            },
          ];
        },
      }
    : {}),
};

export default nextConfig;

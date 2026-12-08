import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  outputFileTracingIncludes: {
    "/api/**/*": [
      "./db/migrations/**/*",
      "./node_modules/@electric-sql/pglite/dist/**/*",
    ],
    "/**": [
      "./db/migrations/**/*",
      "./node_modules/@electric-sql/pglite/dist/**/*",
    ],
  },
};

export default nextConfig;

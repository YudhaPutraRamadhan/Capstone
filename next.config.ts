import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_SERVER } from "next/constants";
import { requireSessionSecret } from "./src/lib/sessionSecret.cjs";
import { CLOSED_CSP, SECURITY_HEADERS } from "./src/lib/security-headers";

const nextConfig: NextConfig = {
  // Menghasilkan deployment mandiri (server.js + dependensi minimal)
  // sehingga server internal tidak perlu `npm install` saat menjalankan aplikasi.
  output: "standalone",
  images: {
    // Database-backed covers must pass the current publication or session check on every request.
    localPatterns: [{ pathname: "/landing/**", search: "" }],
  },
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: Object.entries({
      ...SECURITY_HEADERS, "Content-Security-Policy": CLOSED_CSP,
    }).map(([key, value]) => ({ key, value })) }];
  },
  async rewrites() {
    return [{ source: "/docs/:filename", destination: "/api/documents/:filename" }];
  },
  serverExternalPackages: ["pg"],
  outputFileTracingExcludes: { "/*": ["./data/**/*"] },
  experimental: {
    agentUpgrade: "security",
    // Worker threads avoid failures when spawning the CSS loader on Windows.
    ...(process.platform === "win32" && {
      turbopackPluginRuntimeStrategy: "workerThreads",
    }),
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default function config(phase: string): NextConfig {
  if (phase === PHASE_DEVELOPMENT_SERVER || phase === PHASE_PRODUCTION_SERVER) {
    requireSessionSecret();
  }
  return nextConfig;
}

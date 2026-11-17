import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Menghasilkan deployment mandiri (server.js + dependensi minimal)
  // sehingga server internal tidak perlu `npm install` saat menjalankan aplikasi.
  output: "standalone",
  serverExternalPackages: ["pg"],
  outputFileTracingExcludes: { "/*": ["./data/**/*"] },
  // Worker threads avoid failures when spawning the CSS loader on Windows.
  ...(process.platform === "win32" && {
    experimental: { turbopackPluginRuntimeStrategy: "workerThreads" },
  }),
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

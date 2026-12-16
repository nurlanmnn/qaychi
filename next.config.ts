import type { NextConfig } from "next";

// Every page in Qaychi shows live booking data, so we render on each request
// instead of using Cache Components.
const nextConfig: NextConfig = {
  experimental: {
    // Work photos are shrunk in the browser first (about 0.3-1 MB for both sizes);
    // this leaves room without going near Vercel's 4.5 MB request limit.
    serverActions: { bodySizeLimit: "4mb" },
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

export default nextConfig;

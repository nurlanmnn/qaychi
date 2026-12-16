import type { NextConfig } from "next";

// Every page in Qaychi shows live booking data, so we render on each request
// instead of using Cache Components.
const nextConfig: NextConfig = {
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

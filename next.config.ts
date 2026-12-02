import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Remotion renders videos with its own webpack bundle, headless Chrome and native binaries:
  // load it with plain Node require instead of bundling it into the server build.
  serverExternalPackages: ["@remotion/bundler", "@remotion/renderer", "esbuild"],
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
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

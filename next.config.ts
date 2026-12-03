import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async rewrites() {
    return [
      {
        source: "/ghpvc",
        destination: "/api/badge",
      },
    ];
  },
};

export default nextConfig;

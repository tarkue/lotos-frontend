import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  ...(process.env.LOTOS_E2E === "1" && { devIndicators: false }),
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "verybaddomain.site",
      },
    ],
  },
};

export default nextConfig;

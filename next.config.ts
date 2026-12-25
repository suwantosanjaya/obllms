import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["unmenaced-donald-erubescent.ngrok-free.dev"],
  experimental: {
    serverActions: {
      bodySizeLimit: '10mb',
    },
  },
};

export default nextConfig;

import('@opennextjs/cloudflare').then(m => m.initOpenNextCloudflareForDev());

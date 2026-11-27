import type { NextConfig } from "next";

// Jede Seite hängt an der angemeldeten Person; deshalb rein dynamisch ohne Cache Components.
const nextConfig: NextConfig = {
  experimental: {
    serverActions: { bodySizeLimit: "12mb" }, // Datei-Uploads bis 10 MB
  },
  serverExternalPackages: ["unpdf", "mammoth"],
};

export default nextConfig;

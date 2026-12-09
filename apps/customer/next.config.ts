import fs from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

// Load root .env when running inside monorepo workspace if vars aren't already set
const rootEnvPath = path.resolve(process.cwd(), "../../.env");
if (fs.existsSync(rootEnvPath)) {
  for (const line of fs.readFileSync(rootEnvPath, "utf8").split(/\r?\n/)) {
    const match = line.match(/^([^#=]+)=(.*)$/);
    if (match) {
      const key = match[1].trim();
      if (!process.env[key]) {
        process.env[key] = match[2].trim();
      }
    }
  }
}

const isCapacitorExport = process.env.CAPACITOR_EXPORT === "true";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@padma/shared"],
  ...(isCapacitorExport ? { output: "export" } : {}),
  images: {
    unoptimized: isCapacitorExport,
  },
};

export default nextConfig;

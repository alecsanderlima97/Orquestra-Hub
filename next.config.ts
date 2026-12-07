import type { NextConfig } from "next";

const firebaseProjectId = (process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "").replace(/['"\s]/g, "");

const nextConfig: NextConfig = {
  allowedDevOrigins: ["192.168.1.37"],
  async rewrites() {
    if (!firebaseProjectId) return [];
    // Encaminha o handler de login do Firebase pelo próprio domínio (necessário no Safari/iOS).
    return [
      { destination: `https://${firebaseProjectId}.firebaseapp.com/__/auth/:path*`, source: "/__/auth/:path*" },
      { destination: `https://${firebaseProjectId}.firebaseapp.com/__/firebase/:path*`, source: "/__/firebase/:path*" },
    ];
  },
};

export default nextConfig;

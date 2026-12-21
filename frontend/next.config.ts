import type { NextConfig } from "next";

const cspReportOnly = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://challenges.cloudflare.com https://www.googletagmanager.com https://connect.facebook.net https://scripts.sandbox.bka.sh https://scripts.pay.bka.sh",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob: http://localhost http://127.0.0.1 https://innovacomputersbd.com https://www.innovacomputersbd.com https://api.qrserver.com https://www.google-analytics.com https://www.facebook.com",
  "connect-src 'self' http://localhost http://127.0.0.1 https://innovacomputersbd.com https://www.innovacomputersbd.com https://www.google-analytics.com https://region1.google-analytics.com https://challenges.cloudflare.com https://tokenized.sandbox.bka.sh https://tokenized.pay.bka.sh",
  "frame-src 'self' https://challenges.cloudflare.com https://www.googletagmanager.com https://www.google.com https://maps.google.com",
  "media-src 'self' blob:",
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      { protocol: "http", hostname: "localhost" },
      { protocol: "http", hostname: "127.0.0.1" },
      { protocol: "https", hostname: "innovacomputersbd.com" },
      { protocol: "https", hostname: "www.innovacomputersbd.com" },
    ],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // camera=(self) is required by QrCameraScanner, StudentForm webcam photo, and FinanceFormPage WebcamCaptureModal
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
          { key: "Content-Security-Policy-Report-Only", value: cspReportOnly },
        ],
      },
    ];
  },
  async rewrites() {
    const backend = (process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost/innova-old").replace(/\/+$/, "");
    return [
      {
        source: "/iclock/:path*",
        destination: `${backend}/iclock/:path*`,
      },
    ];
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

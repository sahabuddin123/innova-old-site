import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";

function parseOrigin(raw?: string): string | null {
  if (!raw) return null;
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
}

function parseHostname(raw?: string): { protocol: "http" | "https"; hostname: string } | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return {
      protocol: parsed.protocol === "https:" ? "https" : "http",
      hostname: parsed.hostname,
    };
  } catch {
    return null;
  }
}

const extraOrigins = Array.from(
  new Set(
    [
      parseOrigin(process.env.NEXT_PUBLIC_API_BASE_URL),
      parseOrigin(process.env.NEXT_PUBLIC_BACKEND_URL),
      parseOrigin(process.env.NEXT_PUBLIC_ASSET_URL),
      parseOrigin(process.env.NEXT_PUBLIC_SITE_URL),
    ].filter((origin): origin is string => Boolean(origin))
  )
);

const devLocalOrigins = isProd ? [] : ["http://localhost", "http://127.0.0.1"];

const imgSources = Array.from(
  new Set([
    "'self'",
    "data:",
    "blob:",
    ...devLocalOrigins,
    "https://innovacomputersbd.com",
    "https://www.innovacomputersbd.com",
    ...extraOrigins,
    "https://api.qrserver.com",
    "https://www.google-analytics.com",
    "https://www.facebook.com",
  ])
);

const connectSources = Array.from(
  new Set([
    "'self'",
    ...devLocalOrigins,
    "https://innovacomputersbd.com",
    "https://www.innovacomputersbd.com",
    ...extraOrigins,
    "https://www.google-analytics.com",
    "https://region1.google-analytics.com",
    "https://challenges.cloudflare.com",
    "https://tokenized.sandbox.bka.sh",
    "https://tokenized.pay.bka.sh",
  ])
);

const cspReportOnly = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://challenges.cloudflare.com https://www.googletagmanager.com https://connect.facebook.net https://scripts.sandbox.bka.sh https://scripts.pay.bka.sh",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  `img-src ${imgSources.join(" ")}`,
  `connect-src ${connectSources.join(" ")}`,
  "frame-src 'self' https://challenges.cloudflare.com https://www.googletagmanager.com https://www.google.com https://maps.google.com",
  "media-src 'self' blob:",
].join("; ");

const baseRemotePatterns: Array<{ protocol: "http" | "https"; hostname: string }> = [
  ...(isProd
    ? []
    : ([
        { protocol: "http", hostname: "localhost" },
        { protocol: "http", hostname: "127.0.0.1" },
      ] as Array<{ protocol: "http" | "https"; hostname: string }>)),
  { protocol: "https", hostname: "innovacomputersbd.com" },
  { protocol: "https", hostname: "www.innovacomputersbd.com" },
];

for (const rawUrl of [
  process.env.NEXT_PUBLIC_ASSET_URL,
  process.env.NEXT_PUBLIC_BACKEND_URL,
  process.env.NEXT_PUBLIC_SITE_URL,
]) {
  const entry = parseHostname(rawUrl);
  if (
    entry &&
    !baseRemotePatterns.some(
      (existing) => existing.protocol === entry.protocol && existing.hostname === entry.hostname
    )
  ) {
    baseRemotePatterns.push(entry);
  }
}

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: baseRemotePatterns,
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
  async redirects() {
    return [
      { source: "/seminors", destination: "/seminars", permanent: true },
      { source: "/seminorsreg/:id", destination: "/seminars/:id/register", permanent: true },
      { source: "/frelanching", destination: "/freelancing", permanent: true },
    ];
  },
  async rewrites() {
    // In production, Nginx routes /iclock/* directly to Laravel PHP-FPM before Next.js.
    // Only proxy via Next.js in local dev or when NEXT_PUBLIC_BACKEND_URL is explicitly set.
    const explicitBackend = process.env.NEXT_PUBLIC_BACKEND_URL;
    if (isProd && !explicitBackend) {
      return [];
    }
    const backend = (explicitBackend || "http://localhost/innova-old").replace(/\/+$/, "");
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

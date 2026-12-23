import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

const DISALLOW_PRIVATE = [
  "/admin",
  "/admin/",
  "/portal",
  "/portal/",
  "/login",
  "/api",
  "/api/",
  "/std/",
  "/emp/",
  "/sessions/",
  "/frontend/",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: DISALLOW_PRIVATE,
      },
      // Explicit AI search & generative engine crawler access (GEO/AEO)
      {
        userAgent: [
          "OAI-SearchBot",
          "ChatGPT-User",
          "GPTBot",
          "ClaudeBot",
          "PerplexityBot",
          "Google-Extended",
          "Applebot-Extended",
          "Amazonbot",
        ],
        allow: ["/", "/llms.txt", "/llms-full.txt", "/meta-catalog.xml"],
        disallow: DISALLOW_PRIVATE,
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}

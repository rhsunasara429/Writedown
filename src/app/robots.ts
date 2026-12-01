import type { MetadataRoute } from "next"
import { getBaseUrl } from "@/lib/site"

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getBaseUrl()

  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/studio", "/api"],
    },
    ...(baseUrl ? { sitemap: `${baseUrl.toString().replace(/\/$/, "")}/sitemap.xml` } : {}),
  }
}
import type { MetadataRoute } from "next"
import { getBaseUrl } from "@/lib/site"

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = getBaseUrl()
  if (!baseUrl) return []

  const base = baseUrl.toString().replace(/\/$/, "")

  return [
    {
      url: base,
      lastModified: new Date(),
      changeFrequency: "yearly",
      priority: 1,
    },
    {
      url: `${base}/login`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.8,
    },
  ]
}
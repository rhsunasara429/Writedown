export const SITE_TITLE = "Writedown — Your AI study studio"
export const SITE_DESCRIPTION =
  "Turn lecture notes into slide decks, reports, and research with AI agents"

export function getBaseUrl(): URL | undefined {
  const url = process.env.NEXT_PUBLIC_SITE_URL?.trim()
  if (!url) return undefined
  try {
    return new URL(url)
  } catch {
    return undefined
  }
}

export const siteUrl = getBaseUrl()

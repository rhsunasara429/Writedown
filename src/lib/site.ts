export const SITE_TITLE = "Writedown — Build your own AI agents for academic tasks"
export const SITE_DESCRIPTION =
  "Build reusable AI agents for presentations, reports, study, and research. Completely free during beta."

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
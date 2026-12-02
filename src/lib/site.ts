export const SITE_TITLE = "Writedown — Build your own AI agents for academic tasks"
export const SITE_DESCRIPTION =
  "Build your own AI agents that handle your academic tasks. Choose a skill, customize how it works, and get useful academic outputs. Free for students."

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

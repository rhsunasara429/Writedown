import { getCloudflareContext } from "@opennextjs/cloudflare";

/**
 * Owner-only admin access, driven by the ADMIN_EMAIL environment variable.
 * Access fails closed: when ADMIN_EMAIL is unset or blank, nobody is an
 * admin. Set the real address in .dev.vars locally and in the Cloudflare
 * dashboard/variables for production (see .dev.vars.example).
 */
export async function getAdminEmail(): Promise<string> {
  try {
    const { env } = await getCloudflareContext({ async: true });
    const value = (env as unknown as Record<string, unknown>).ADMIN_EMAIL;
    if (typeof value === "string" && value.trim()) {
      return value.trim().toLowerCase();
    }
  } catch {
    // Fall through to process.env for local runs.
  }
  return (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
}

export function isAdminEmail(email: string, adminEmail: string): boolean {
  if (!adminEmail) return false;
  return email.trim().toLowerCase() === adminEmail;
}

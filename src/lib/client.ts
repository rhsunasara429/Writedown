import type { CreditErrorPayload, CreditOutcome } from "@/lib/credit-types";

export class ApiError extends Error {
  status: number;
  code?: string;
  credit?: CreditOutcome;

  constructor(
    message: string,
    status: number,
    details?: { code?: string; credit?: CreditOutcome }
  ) {
    super(message);
    this.status = status;
    this.code = details?.code;
    this.credit = details?.credit;
  }
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    credentials: "same-origin",
    headers: {
      ...(init?.body ? { "content-type": "application/json" } : {}),
      ...(init?.headers ?? {}),
    },
  });

  const data = (await res.json().catch(() => ({}))) as T & CreditErrorPayload;
  if (!res.ok) {
    if (
      res.status === 401 &&
      typeof window !== "undefined" &&
      !path.startsWith("/api/auth/")
    ) {
      window.dispatchEvent(new Event("wd:unauthorized"));
    }
    throw new ApiError(data.error ?? `Request failed (${res.status})`, res.status, {
      code: data.code,
      credit: data.credit,
    });
  }
  return data;
}

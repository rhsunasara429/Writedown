export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function getStoredKey(): string {
  if (typeof window === "undefined") return "";
  return localStorage.getItem("studio-key") ?? "";
}

export function getDeviceId(): string {
  if (typeof window === "undefined") return "";
  let id = localStorage.getItem("studio-device");
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem("studio-device", id);
  }
  return id;
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const key = getStoredKey();
  const deviceId = getDeviceId();
  const res = await fetch(path, {
    ...init,
    credentials: "same-origin",
    headers: {
      ...(init?.body ? { "content-type": "application/json" } : {}),
      ...(key ? { "x-gemini-key": key } : {}),
      ...(deviceId ? { "x-device-id": deviceId } : {}),
      ...(init?.headers ?? {}),
    },
  });

  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    if (
      res.status === 401 &&
      typeof window !== "undefined" &&
      !path.startsWith("/api/auth/")
    ) {
      window.dispatchEvent(new Event("wd:unauthorized"));
    }
    throw new ApiError(data.error ?? `Request failed (${res.status})`, res.status);
  }
  return data;
}

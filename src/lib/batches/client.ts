/** Browser helper for the /api/batches routes. Never throws; network failures come back as a friendly error. */
export async function api<T = Record<string, unknown>>(
  url: string,
  method: "GET" | "POST" | "PATCH" | "PUT",
  body?: unknown,
): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  try {
    const response = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = (await response.json().catch(() => ({}))) as T & { error?: string };
    if (!response.ok) return { ok: false, error: data.error ?? "Something went wrong. Please try again." };
    return { ok: true, data };
  } catch {
    return { ok: false, error: "Something went wrong. Check your connection and try again." };
  }
}

/** "16:00:00" -> "16:00" for <input type="time"> */
export function toTimeInput(value: string | null): string {
  return value ? value.slice(0, 5) : "";
}

export function formatClock(value: string | null): string {
  if (!value) return "";
  const [h, m] = value.split(":").map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
}

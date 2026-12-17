/** Calls a community API route and returns its JSON, or throws an Error carrying the server's message. */
export async function call<T = { ok: true }>(url: string, method: "POST" | "PATCH" | "PUT" | "DELETE" | "GET", body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: method === "GET" ? undefined : { "content-type": "application/json" },
    body: method === "GET" ? undefined : JSON.stringify(body ?? {}),
  });
  const data = (await res.json().catch(() => ({}))) as T & { message?: string };
  if (!res.ok) throw new Error(data.message ?? "Something went wrong. Try again.");
  return data;
}

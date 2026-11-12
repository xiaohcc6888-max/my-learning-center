import { headers } from "next/headers";
import { notFound } from "next/navigation";

const dateKeys = new Set(["createdAt", "updatedAt", "completedAt", "startDate", "date", "checkinDate", "expiresAt", "startedAt"]);
function revive(value: unknown, key = ""): unknown {
  if (typeof value === "string" && dateKeys.has(key)) return new Date(value);
  if (Array.isArray(value)) return value.map((item) => revive(item));
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([k,v]) => [k,revive(v,k)]));
  return value;
}

/** Server rendering adapter only. Authorization and business rules live in FastAPI. */
export async function backendFetch<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const incoming = await headers();
  const response = await fetch(`${process.env.INTERNAL_API_URL || "http://127.0.0.1:8001"}/api${path}`, {
    method,
    headers: { "content-type": "application/json", cookie: incoming.get("cookie") || "", authorization: incoming.get("authorization") || "" },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: "no-store",
  });
  if (response.status === 404 && method === "GET") notFound();
  const data = await response.json().catch(() => ({ error: "后端服务返回异常" }));
  if (!response.ok) throw new Error(data.error || "后端请求失败");
  return revive(data) as T;
}

export interface BackendUser {
  id:string; name:string; email:string; username:string|null; displayUsername:string|null;
  image:string|null; bio:string|null; createdAt:Date; updatedAt:Date; emailVerified:boolean;
}

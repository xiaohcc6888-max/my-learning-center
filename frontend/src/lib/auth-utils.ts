import { redirect } from "next/navigation";
import { backendFetch, type BackendUser } from "@/lib/backend";

export async function getCurrentUser() {
  const session = await backendFetch<{ user: BackendUser } | null>("/auth/get-session");
  return session?.user ?? null;
}

export async function requireAuth() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** For Route Handlers - returns null instead of redirecting */
export async function getAuthUser() {
  return getCurrentUser();
}

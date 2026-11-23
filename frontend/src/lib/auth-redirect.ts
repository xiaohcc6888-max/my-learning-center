/** 仅允许站内安全相对路径，避免开放重定向或回到认证页死循环。 */
export function resolveSafeRedirect(raw: string | null | undefined, fallback = "/dashboard"): string {
  if (!raw || typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return fallback;
  }
  const pathname = trimmed.split(/[?#]/, 1)[0];
  if (pathname === "/login" || pathname === "/register" || pathname.startsWith("/api/")) {
    return fallback;
  }
  return trimmed;
}

/** 将后端鉴权响应转换为清晰的简体中文提示。 */
export function resolveAuthErrorMessage(
  status: number,
  payload: { error?: unknown; message?: unknown } | null | undefined,
  fallback: string,
): string {
  const raw =
    (typeof payload?.message === "string" && payload.message.trim()) ||
    (typeof payload?.error === "string" && payload.error.trim()) ||
    "";
  if (raw) return raw;
  if (status === 401) return "用户名或密码错误，请核对后重试";
  if (status === 403) return "请求来源未获授权，请通过当前地址刷新页面后重试";
  if (status === 422) return "用户名或密码格式不正确（密码至少 8 位）";
  if (status === 429) return "尝试次数过多，请稍后再试";
  if (status >= 500) return "服务暂时繁忙，请稍后重试";
  return fallback;
}

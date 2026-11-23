"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Eye, EyeSlash, WarningCircle } from "@phosphor-icons/react";
import { resolveAuthErrorMessage, usernameToEmail } from "@/lib/auth-client";
import { toast } from "sonner";

export default function RegisterPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      setLoading(false);
      void fetch("/api/auth/get-session", {
        credentials: "same-origin",
        cache: "no-store",
      })
        .then((res) => (res.ok ? (res.json().catch(() => null) as Promise<{ user?: unknown } | null>) : null))
        .then((data) => {
          if (data?.user) window.location.replace("/dashboard");
        })
        .catch(() => {});
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (loading) return;
    setErrorMsg(null);
    setLoading(true);
    let navigating = false;
    try {
      const trimmed = username.trim();
      const response = await fetch("/api/auth/sign-up/email", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: usernameToEmail(trimmed),
          name: trimmed,
          username: trimmed,
          displayUsername: trimmed,
          password,
        }),
      });
      const data = await response.json().catch(() => null) as { error?: unknown; message?: unknown } | null;
      if (!response.ok) {
        throw new Error(resolveAuthErrorMessage(response.status, data, "创建失败，请重试"));
      }
      const sessionRes = await fetch("/api/auth/get-session", {
        credentials: "same-origin",
        cache: "no-store",
      });
      const sessionData = sessionRes.ok
        ? (await sessionRes.json().catch(() => null) as { user?: unknown } | null)
        : null;
      if (!sessionData?.user) {
        throw new Error("账号已创建，但浏览器未能保存登录状态（可能禁用了 Cookie）。请允许 Cookie 后前往登录页。");
      }
      toast.success("账号已创建");
      navigating = true;
      window.location.assign("/dashboard");
    } catch (error) {
      const msg = error instanceof Error ? error.message : "创建失败，请重试";
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      if (!navigating) setLoading(false);
    }
  }

  return (
    <div className="w-full">
      <div className="mb-8">
        <p className="mb-2.5 text-xs font-semibold tracking-wider text-[#126795]">你的个人学习空间</p>
        <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-[#17344a]">创建学习空间账号</h1>
        <p className="mt-2.5 text-sm leading-6 text-[#46647b]">只需要用户名和密码，不需要邮箱验证码。</p>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-300/80 bg-rose-50/90 px-3.5 py-3 text-xs leading-5 text-rose-800"
        >
          <WarningCircle className="mt-0.5 size-4 shrink-0 text-rose-600" weight="fill" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="block space-y-2">
          <span className="block text-[13px] font-medium text-[#21435c]">用户名</span>
          <input
            value={username}
            onChange={(e) => {
              setUsername(e.target.value);
              if (errorMsg) setErrorMsg(null);
            }}
            required
            minLength={2}
            maxLength={30}
            placeholder="例如：晓红"
            autoComplete="username"
            className="h-12 w-full rounded-xl border border-[#17344a]/20 bg-white/85 px-4 text-base text-[#17344a] shadow-xs outline-none transition placeholder:text-[#6b869b] focus:border-[#126795] focus:bg-white focus:ring-2 focus:ring-[#126795]/15 sm:text-sm"
          />
        </label>

        <label className="block space-y-2">
          <span className="block text-[13px] font-medium text-[#21435c]">密码</span>
          <span className="relative block">
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
              required
              minLength={8}
              placeholder="至少 8 位"
              autoComplete="new-password"
              className="h-12 w-full rounded-xl border border-[#17344a]/20 bg-white/85 px-4 pr-12 text-base text-[#17344a] shadow-xs outline-none transition placeholder:text-[#6b869b] focus:border-[#126795] focus:bg-white focus:ring-2 focus:ring-[#126795]/15 sm:text-sm"
            />
            <button
              type="button"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? "隐藏密码" : "显示密码"}
              className="absolute right-0.5 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-lg text-[#46647b] transition hover:bg-[#126795]/8 hover:text-[#17344a]"
            >
              {showPassword ? <EyeSlash className="size-4" /> : <Eye className="size-4" />}
            </button>
          </span>
        </label>

        <button
          disabled={loading}
          className="group mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#126795] text-sm font-semibold text-white shadow-[0_10px_24px_-8px_rgba(18,103,149,0.42)] transition hover:bg-[#0f5880] active:scale-[0.99] disabled:opacity-60"
        >
          {loading ? (
            "创建中…"
          ) : (
            <>
              创建账号并进入
              <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" weight="bold" />
            </>
          )}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-[#46647b]">
        已有账号？
        <Link href="/login" className="ml-1 font-medium text-[#126795] underline-offset-4 hover:underline">
          返回登录
        </Link>
      </p>
    </div>
  );
}

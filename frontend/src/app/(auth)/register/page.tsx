"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { usernameToEmail } from "@/lib/auth-client";
import { toast } from "sonner";

export default function RegisterPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    try {
      const response = await fetch("/api/auth/sign-up/email", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: usernameToEmail(username.trim()), name: username.trim(), username: username.trim(), displayUsername: username.trim(), password }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || data.error || "创建失败");
      toast.success("账号已创建");
      router.push("/dashboard");
    } catch (error) { toast.error(error instanceof Error ? error.message : "创建失败，请重试"); }
    finally { setLoading(false); }
  }

  return <div className="w-full"><div className="mb-7"><p className="text-xs font-medium text-primary">PERSONAL ACCOUNT</p><h1 className="mt-3 text-[28px] font-semibold tracking-tight text-foreground">创建学习空间账号</h1><p className="mt-2 text-sm leading-6 text-muted-foreground">只需要用户名和密码，不需要邮箱验证码。</p></div><form onSubmit={handleSubmit} className="space-y-4"><label className="block space-y-1.5"><span className="block text-xs font-medium text-foreground/70">用户名</span><input value={username} onChange={(e) => setUsername(e.target.value)} required minLength={2} maxLength={30} placeholder="例如：晓红" className="h-12 w-full rounded-xl border border-border/80 bg-background/40 px-4 text-sm text-foreground outline-none focus:border-primary/60" /></label><label className="block space-y-1.5"><span className="block text-xs font-medium text-foreground/70">密码</span><input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} placeholder="至少 8 位" className="h-12 w-full rounded-xl border border-border/80 bg-background/40 px-4 text-sm text-foreground outline-none focus:border-primary/60" /></label><button disabled={loading} className="h-12 w-full rounded-xl bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-60">{loading ? "创建中…" : "创建账号并进入"}</button></form><p className="mt-6 text-center text-sm text-muted-foreground">已有账号？<a href="/login" className="ml-1 text-primary hover:underline">返回登录</a></p></div>;
}

"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { ArrowRight, Eye, EyeSlash, Sparkle } from "@phosphor-icons/react";
import { toast } from "sonner";

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    try {
      const result = await authClient.signIn.username({ username: username.trim(), password });
      if (result.error) toast.error("用户名或密码错误");
      else router.push(searchParams.get("redirect") || "/dashboard");
    } catch { toast.error("登录失败，请检查用户名和密码"); }
    finally { setLoading(false); }
  }

  return (
    <div className="w-full">
      <div className="mb-7">
        <div className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-[11px] font-medium text-primary"><Sparkle className="size-3" weight="fill" /><span>晓红的个人学习空间</span></div>
        <h1 className="text-[28px] font-semibold leading-tight tracking-tight text-foreground">继续你的学习节奏</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">输入用户名和密码，进入你的学习资料与课程表。</p>
      </div>
      <form onSubmit={handleSubmit} className="space-y-4">
        <label className="block space-y-1.5"><span className="block text-xs font-medium text-foreground/70">用户名</span><input value={username} onChange={(e) => setUsername(e.target.value)} required minLength={2} placeholder="例如：晓红" className="h-12 w-full rounded-xl border border-border/80 bg-background/40 px-4 text-sm text-foreground outline-none focus:border-primary/60" /></label>
        <label className="block space-y-1.5"><span className="block text-xs font-medium text-foreground/70">密码</span><span className="relative block"><input type={showPassword ? "text" : "password"} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} placeholder="至少 8 位" className="h-12 w-full rounded-xl border border-border/80 bg-background/40 px-4 pr-12 text-sm text-foreground outline-none focus:border-primary/60" /><button type="button" onClick={() => setShowPassword((value) => !value)} className="absolute right-2 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center text-muted-foreground">{showPassword ? <EyeSlash /> : <Eye />}</button></span></label>
        <button disabled={loading} className="group flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-60">{loading ? "登录中…" : <>登录 <ArrowRight weight="bold" /></>}</button>
      </form>
      <p className="mt-6 text-center text-sm text-muted-foreground">还没有账号？<a href="/register" className="ml-1 text-primary hover:underline">创建账号</a></p>
    </div>
  );
}

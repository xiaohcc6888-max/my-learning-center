"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  BookOpenText,
  CalendarBlank,
  ChartLine,
  GraduationCap,
  List,
  ListChecks,
  SignOut,
  Sparkle,
  SquaresFour,
  Timer,
  X,
} from "@phosphor-icons/react";
import { cn } from "@/lib/utils";
import { authClient } from "@/lib/auth-client";
import { AppAvatar } from "@/components/ui/app-avatar";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { NotificationBell } from "@/components/layout/notification-bell";
import { useSceneCopy } from "@/context/scene-context";
import { PaletteSwitch } from "@/components/campus/palette-switch";
import { CampusClock } from "@/components/campus/campus-time";

interface TopNavProps {
  user: {
    id: string;
    name: string;
    email: string;
    image?: string | null;
  };
}

const STATIC_NAV = [
  { href: "/schedule", label: "课表", icon: CalendarBlank },
  { href: "/plans", label: "计划", icon: ListChecks },
  { href: "/docs", label: "阅读", icon: BookOpenText },
  { href: "/statistics", label: "统计", icon: ChartLine },
] as const;

export function TopNav({ user }: TopNavProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [hoveredHref, setHoveredHref] = useState<string | null>(null);
  const [dockExpanded, setDockExpanded] = useState(false);
  const [dockPinned, setDockPinned] = useState(false);
  const [avatarId, setAvatarId] = useState(user.image ?? null);
  const dockRef = useRef<HTMLDivElement>(null);
  const leaveTimerRef = useRef<number | null>(null);

  // 头像更新事件（profile 页换头像后派发）：右上角头像立即同步，不依赖 layout 刷新时机
  useEffect(() => {
    function onAvatarChanged(e: Event) {
      const detail = (e as CustomEvent<string>).detail;
      if (detail) setAvatarId(detail);
    }
    window.addEventListener("avatar:changed", onAvatarChanged);
    return () => window.removeEventListener("avatar:changed", onAvatarChanged);
  }, []);

  // 点击空白处或按 Esc 收起展开态导航胶囊
  useEffect(() => {
    if (!dockExpanded && !dockPinned) return;
    const onPointerDown = (e: PointerEvent) => {
      if (dockRef.current && !dockRef.current.contains(e.target as Node)) {
        setDockPinned(false);
        setDockExpanded(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDockPinned(false);
        setDockExpanded(false);
      }
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [dockExpanded, dockPinned]);

  useEffect(() => {
    return () => {
      if (leaveTimerRef.current) window.clearTimeout(leaveTimerRef.current);
    };
  }, []);

  const { labelShort } = useSceneCopy();

  const fullNav = [
    { href: "/dashboard", label: labelShort, icon: Timer },
    ...STATIC_NAV,
  ];

  const notifyRouteStart = (href: string) => {
    if (typeof window !== "undefined" && href !== pathname) {
      window.dispatchEvent(new CustomEvent("workspace:route-start", { detail: href }));
    }
  };

  const isActive = (href: string) =>
    pathname === href || (href !== "/dashboard" && pathname.startsWith(href));

  // 全屏计划/文档工作台自带顶栏与主题切换，避免双顶栏透传叠加
  const isStudioRoute =
    /^\/plans\/[^/]+\/studio(\/|$)/.test(pathname) ||
    /^\/docs\/[^/]+(\/|$)/.test(pathname);
  if (isStudioRoute) return null;

  const displayName = user.name?.trim() || "学习者";
  const currentNav = fullNav.find((item) => isActive(item.href)) ?? fullNav[0];
  const CurrentIcon = currentNav.icon;

  const handleDockEnter = () => {
    if (leaveTimerRef.current) {
      window.clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
    setDockExpanded(true);
  };

  const handleDockLeave = () => {
    setHoveredHref(null);
    if (dockPinned) return;
    if (leaveTimerRef.current) window.clearTimeout(leaveTimerRef.current);
    leaveTimerRef.current = window.setTimeout(() => {
      setDockExpanded(false);
    }, 220);
  };

  const handleDockToggleClick = () => {
    const next = !(dockExpanded && dockPinned);
    setDockPinned(next);
    setDockExpanded(next);
  };

  const handleNavClick = (href: string) => {
    notifyRouteStart(href);
    setDockPinned(false);
    setDockExpanded(false);
  };

  const handleSignOut = async () => {
    try {
      await fetch("/api/auth/sign-out", {
        method: "POST",
        credentials: "same-origin",
      });
    } catch {
      try {
        await authClient.signOut();
      } catch {
        /* session 可能已失效 */
      }
    }
    window.location.assign("/login");
  };

  return (
    <>
      <header className="dashboard-nav pointer-events-none sticky top-0 z-40 w-full text-foreground">
        <div className="dashboard-nav__inner mx-auto flex h-20 max-w-[1440px] items-center justify-between gap-3 px-4 md:px-6 lg:px-8">
          {/* 移动端左侧紧凑入口（< 768px） */}
          <Link
            href="/dashboard"
            onClick={() => notifyRouteStart("/dashboard")}
            className="group pointer-events-auto flex h-11 shrink-0 items-center gap-2 rounded-full border border-[var(--surface-card-border)] bg-[var(--surface-nav-bg)] p-1.5 pr-3.5 text-xs font-semibold text-foreground shadow-[var(--surface-card-shadow)] backdrop-blur-xl transition-colors hover:border-[var(--surface-nav-hover-border)] md:hidden"
          >
            <span className="flex size-8 items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform duration-300 group-hover:-rotate-6">
              <GraduationCap className="size-4" weight="duotone" />
            </span>
            <span className="whitespace-nowrap">{currentNav.label}</span>
          </Link>

          {/* 桌面 & 平板：可收放灵动图标胶囊（平时精简为小图标，悬停或点击后顺滑展开 5 大模块） */}
          <div
            ref={dockRef}
            data-expanded={dockExpanded ? "true" : "false"}
            onMouseEnter={handleDockEnter}
            onMouseLeave={handleDockLeave}
            onFocus={handleDockEnter}
            onBlur={(e) => {
              if (!dockRef.current?.contains(e.relatedTarget as Node)) {
                setDockPinned(false);
                setDockExpanded(false);
              }
            }}
            className="atomic-nav pointer-events-auto hidden items-center shadow-[var(--surface-card-shadow),inset_0_1px_0_rgba(255,255,255,0.35)] md:flex"
          >
            {/* 左侧图标触发器：点击可展开/收起，移入自动展开 */}
            <button
              type="button"
              onClick={handleDockToggleClick}
              aria-expanded={dockExpanded}
              aria-label={dockExpanded ? "收起空间导航" : `展开学习空间导航（当前：${currentNav.label}）`}
              className="group flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-full pl-0.5 pr-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.35)] transition-transform duration-300 group-hover:scale-105 group-active:scale-95">
                <GraduationCap className="size-4" weight="duotone" />
              </span>

              {/* 收起态显示：当前页面小图标 + 名称 + 展开四宫格提示 */}
              <div className="atomic-nav__compact">
                <div className="atomic-nav__compact-inner flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[13px] font-semibold text-foreground">
                    <CurrentIcon className="size-4 text-primary" weight="duotone" />
                    {currentNav.label}
                  </span>
                  <span className="flex size-6 items-center justify-center rounded-full bg-foreground/[0.06] text-muted-foreground transition-colors group-hover:bg-primary/15 group-hover:text-primary">
                    <SquaresFour className="size-3.5" weight="duotone" />
                  </span>
                </div>
              </div>
            </button>

            {/* 展开态：5 大图标 + 文字导航项（自习 / 课表 / 计划 / 阅读 / 统计） */}
            <div className="atomic-nav__drawer">
              <div className="atomic-nav__drawer-inner">
                <nav
                  className="flex items-center gap-1 pr-1"
                  aria-label="主导航"
                  onMouseLeave={() => setHoveredHref(null)}
                >
                  {fullNav.map((item) => {
                    const active = isActive(item.href);
                    const hovered = hoveredHref === item.href && !active;
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        onClick={() => handleNavClick(item.href)}
                        onMouseEnter={() => setHoveredHref(item.href)}
                        onFocus={() => setHoveredHref(item.href)}
                        onBlur={() => setHoveredHref(null)}
                        className={cn(
                          "relative inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium whitespace-nowrap transition-colors duration-200 active:scale-[0.97]",
                          active
                            ? "text-primary-foreground font-semibold"
                            : "text-muted-foreground hover:text-foreground",
                        )}
                      >
                        {hovered && (
                          <motion.span
                            layoutId="top-nav-hover-pill"
                            className="absolute inset-0 rounded-full bg-foreground/[0.065]"
                            transition={{ type: "spring", stiffness: 460, damping: 36 }}
                          />
                        )}
                        {active && (
                          <motion.span
                            layoutId="top-nav-active-pill"
                            className="absolute inset-0 rounded-full bg-primary shadow-[0_6px_16px_-6px_color-mix(in_srgb,var(--ws-accent)_60%,transparent),inset_0_1px_0_rgba(255,255,255,0.3)]"
                            transition={{ type: "spring", stiffness: 400, damping: 32 }}
                          />
                        )}
                        <Icon
                          className="relative z-10 size-4 shrink-0"
                          weight={active ? "fill" : "duotone"}
                        />
                        <span className="relative z-10">{item.label}</span>
                      </Link>
                    );
                  })}
                </nav>
              </div>
            </div>
          </div>

          {/* 右侧：通知 + 主题 + 时钟 + 用户菜单（桌面） */}
          <div className="dashboard-nav__tools pointer-events-auto ml-auto hidden shrink-0 items-center gap-1.5 rounded-full border border-[var(--surface-card-border)] bg-[var(--surface-nav-bg)] px-2 py-1 shadow-[var(--surface-card-shadow)] backdrop-blur-xl lg:flex">
            <NotificationBell />
            <PaletteSwitch />
            <CampusClock compact />
            <DropdownMenu>
              <DropdownMenuTrigger
                aria-label={`打开用户菜单（${displayName}）`}
                className="flex size-9 items-center justify-center rounded-full bg-foreground/[0.05] p-0.5 transition-all hover:bg-foreground/[0.1] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <AppAvatar image={avatarId} name={displayName} size="sm" />
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="w-60 rounded-2xl border border-border bg-[var(--surface-elevated)] p-1.5 text-foreground shadow-2xl backdrop-blur-2xl"
              >
                <div className="flex items-center gap-3 px-3 py-2.5">
                  <AppAvatar image={avatarId} name={displayName} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-foreground">{displayName}</p>
                    <p className="truncate text-xs text-muted-foreground">{user.email ?? ""}</p>
                  </div>
                </div>
                <div className="mx-2 my-1 h-px bg-border/60" />
                <DropdownMenuItem
                  onClick={() => router.push("/agent")}
                  className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-foreground/90 transition-colors hover:bg-foreground/[0.06] focus:bg-foreground/[0.06]"
                >
                  <Sparkle className="size-4 text-primary" weight="duotone" />
                  独立 AI 学习助手
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => void handleSignOut()}
                  className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-foreground/85 transition-colors hover:bg-foreground/[0.06] focus:bg-foreground/[0.06]"
                >
                  <SignOut className="size-4 text-[var(--status-danger)]" />
                  退出登录
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* 移动端 & 平板/横屏右侧工具：通知 + 主题 + 菜单（始终右对齐，绝不与左侧导航重叠） */}
          <div className="dashboard-nav__mobile-tools pointer-events-auto ml-auto flex shrink-0 items-center gap-2 lg:hidden">
            <NotificationBell />
            <PaletteSwitch />
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger
                aria-label="打开导航菜单"
                className="flex h-11 items-center gap-2 rounded-full border border-[var(--surface-card-border)] bg-[var(--surface-nav-bg)] p-1.5 pr-3 text-foreground shadow-[var(--surface-card-shadow)] backdrop-blur-xl transition-colors hover:border-[var(--surface-nav-hover-border)]"
              >
                <List className="h-4 w-4" aria-hidden="true" />
                <AppAvatar image={avatarId} name={displayName} size="sm" />
              </SheetTrigger>
              <SheetContent side="right" className="flex w-72 flex-col overflow-hidden p-0" showCloseButton={false}>
                <div className="flex h-14 shrink-0 items-center justify-between border-b border-border px-4">
                  <div className="flex items-center gap-2.5">
                    <div className="flex size-8 items-center justify-center rounded-full bg-primary text-primary-foreground">
                      <GraduationCap className="size-4" weight="duotone" />
                    </div>
                    <span className="text-sm font-semibold">我的学习空间</span>
                  </div>
                  <Button variant="ghost" size="icon" aria-label="关闭菜单" onClick={() => setOpen(false)}>
                    <X className="h-4 w-4" />
                  </Button>
                </div>
                <div className="flex-1 overflow-y-auto">
                  <div className="px-4 pt-3"><CampusClock compact /></div>
                  <nav className="grid gap-1 p-3" aria-label="移动导航">
                    {fullNav.map((item) => (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => {
                          notifyRouteStart(item.href);
                          setOpen(false);
                        }}
                        className={cn(
                          "flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors",
                          isActive(item.href)
                            ? "bg-primary/14 text-primary font-semibold"
                            : "text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground",
                        )}
                      >
                        <item.icon
                          weight={isActive(item.href) ? "fill" : "regular"}
                          className="h-5 w-5"
                        />
                        {item.label}
                      </Link>
                    ))}
                    <Link
                      href="/agent"
                      onClick={() => setOpen(false)}
                      className={cn(
                        "flex min-h-11 items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors",
                        isActive("/agent")
                          ? "bg-primary/14 text-primary font-semibold"
                          : "text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground",
                      )}
                    >
                      <Sparkle weight={isActive("/agent") ? "fill" : "duotone"} className="h-5 w-5 text-primary" />
                      AI 学习助手
                    </Link>
                  </nav>
                </div>
                <div className="shrink-0 border-t border-border/60 p-3.5">
                  <div className="flex flex-col gap-2.5 rounded-2xl border border-border bg-foreground/[0.03] p-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <AppAvatar image={avatarId} name={displayName} size="sm" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold">{displayName}</p>
                        <p className="truncate text-xs text-muted-foreground">{user.email ?? ""}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        void handleSignOut();
                      }}
                      className="flex min-h-10 items-center justify-center gap-2 rounded-xl bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90"
                    >
                      <SignOut className="size-4" />
                      退出登录
                    </button>
                  </div>
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </header>
    </>
  );
}

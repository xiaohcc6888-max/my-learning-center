"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CalendarBlank, ChartLine, ListChecks, Note } from "@phosphor-icons/react";
import { PomodoroStation } from "./pomodoro-station";
import { LocalTodoPanel } from "./local-todo-panel";
import { LongPressExit } from "./long-press-exit";
import { randomQuote } from "@/lib/quotes";
import { useScene, useSceneCopy } from "@/context/scene-context";
import { CampusDayPanel } from "@/components/campus/campus-day-panel";

const INITIAL_QUOTE = "把这一段时间留给眼前的事，专注会慢慢长出形状。";

const QUICK_LINKS = [
  { href: "/schedule", label: "查看课表", icon: CalendarBlank },
  { href: "/plans", label: "学习计划", icon: ListChecks },
  { href: "/docs", label: "学习文档", icon: Note },
  { href: "/statistics", label: "学习统计", icon: ChartLine },
] as const;

export function RainforestFocusRoom() {
  const [immersive, setImmersive] = useState(false);
  const { scene } = useScene();
  const { roomTitle } = useSceneCopy();
  // 确定性初始值：彻底消除 SSR 与客户端随机语录不一致导致的 React Hydration #418
  const [quote, setQuote] = useState(INITIAL_QUOTE);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      setQuote(randomQuote(scene));
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [scene]);

  // 挂到 body 上复用 .rainforest-immersive 规则：隐藏顶部导航 / 悬浮球 / 环境音，并锁定滚动
  useEffect(() => {
    if (immersive) document.body.classList.add("rainforest-immersive");
    else document.body.classList.remove("rainforest-immersive");
    return () => document.body.classList.remove("rainforest-immersive");
  }, [immersive]);

  function enterImmersive() {
    setQuote(randomQuote(scene));
    if (typeof document !== "undefined") {
      (document.activeElement as HTMLElement | null)?.blur?.();
    }
    setImmersive(true);
  }

  return (
    <AnimatePresence initial={false}>
      {immersive ? (
        <motion.div
          key="immersive"
          initial={reduceMotion ? false : { opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={reduceMotion ? {} : { opacity: 0, scale: 1.01 }}
          transition={{ duration: 0.32, ease: "easeOut" }}
          className="fixed inset-0 z-[60] flex select-none flex-col items-center justify-center bg-transparent px-6"
        >
          <PomodoroStation immersive />
          <motion.p
            key={quote}
            initial={reduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.08, ease: "easeOut" }}
            className="mt-8 max-w-md cursor-default rounded-full border border-[var(--surface-panel-border)] bg-[color-mix(in_srgb,var(--surface-panel-bg)_68%,transparent)] px-5 py-2 text-center text-sm font-normal leading-relaxed tracking-wide text-foreground/85 shadow-sm backdrop-blur-md"
          >
            「{quote}」
          </motion.p>
          <LongPressExit onExit={() => setImmersive(false)} />
        </motion.div>
      ) : (
        <motion.div
          key="room"
          initial={{ opacity: 1, scale: 1 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={reduceMotion ? {} : { opacity: 0, scale: 0.985 }}
          transition={{ duration: 0.28, ease: "easeOut" }}
          className="focus-room-shell flex flex-1 flex-col px-4 pb-10 pt-24 sm:px-6 sm:pt-28 lg:px-8"
        >
          <div className="mx-auto flex w-full max-w-[1180px] flex-1 flex-col">
            <motion.header
              className="mb-5 flex shrink-0 flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"
              initial={reduceMotion ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, ease: "easeOut" }}
            >
              <div>
                <p className="product-eyebrow">今日自习工作台</p>
                <h1 className="product-title">{roomTitle}</h1>
              </div>

              {/* 简洁快捷入口：无需找导航即可直达核心模块 */}
              <nav aria-label="快捷入口" className="flex flex-wrap items-center gap-2">
                {QUICK_LINKS.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[var(--surface-panel-border)] bg-[var(--surface-panel-bg)] px-3 py-1.5 text-xs font-medium text-foreground shadow-xs backdrop-blur-xl transition hover:-translate-y-0.5 hover:border-primary/40 hover:text-primary"
                  >
                    <item.icon className="size-3.5 text-primary" weight="duotone" />
                    {item.label}
                  </Link>
                ))}
              </nav>
            </motion.header>

            {/* 响应式工作台网格：桌面与横屏平板采用左右双栏（左专注、右时间+待办）；竖屏手机先呈现时间与专注计时 */}
            <div className="grid flex-1 gap-5 md:grid-cols-[minmax(0,1fr)_316px] md:grid-rows-[auto_minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_372px]">
              <motion.div
                className="order-2 min-h-0 md:order-none md:col-start-1 md:row-span-2"
                initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.04, ease: "easeOut" }}
              >
                <PomodoroStation onStart={enterImmersive} quote={quote} />
              </motion.div>
              <motion.div
                className="order-1 md:order-none md:col-start-2 md:row-start-1"
                initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.09, ease: "easeOut" }}
              >
                <CampusDayPanel />
              </motion.div>
              <motion.div
                className="order-3 min-h-0 md:order-none md:col-start-2 md:row-start-2"
                initial={reduceMotion ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.14, ease: "easeOut" }}
              >
                <LocalTodoPanel />
              </motion.div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

"use client";

import {
  ArrowCounterClockwise,
  ArrowRight,
  CalendarBlank,
  ChatCircleDots,
  ClockCountdown,
  DotsSixVertical,
  ListChecks,
  PaperPlaneTilt,
  Sparkle,
  Stop,
  WarningCircle,
  X,
} from "@phosphor-icons/react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent as ReactPointerEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { toast } from "sonner";
import { MessageBubble } from "@/components/ai/message-bubble";
import { resolveAvatarSrc } from "@/lib/avatar-presets";
import type { ChatMessage } from "@/types";

interface CompanionUser {
  name: string;
  image?: string | null;
}

interface CompanionContext {
  date: string;
  weekday: string;
  today: {
    courses: { courseName: string; period: string; startTime: string; endTime: string; classroom?: string | null }[];
    pendingTasks: { title: string; planId: string }[];
    pendingCount: number;
    completedCount: number;
    focusMinutes: number;
  };
  yesterday: { completedCount: number; focusMinutes: number };
  plans: { name: string; progress: number; totalTasks: number; completedTasks: number }[];
  documentCount: number;
  suggestions: string[];
}

const POSITION_KEY = "learning-companion-position";
const PEEK_KEY = "learning-companion-peek";
const CONVERSATION_KEY = "learning-companion-conversation";
const SIZE = 54;
const subscribeToHydration = () => () => {};

interface CompanionDrag {
  target: "bubble" | "panel";
  x: number;
  y: number;
  panelX: number;
  panelY: number;
  bubbleX: number;
  bubbleY: number;
  moved: boolean;
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

function panelSizeFor(viewport: { width: number; height: number }) {
  const shortLandscape = viewport.height <= 520;
  return {
    width: Math.min(380, viewport.width - 24),
    height: shortLandscape
      ? Math.max(240, viewport.height - 20)
      : Math.min(540, viewport.height - 96),
    marginY: shortLandscape ? 10 : 12,
  };
}

function panelPlacementFor(
  position: { x: number; y: number },
  viewport: { width: number; height: number },
) {
  const { width, height, marginY } = panelSizeFor(viewport);
  return {
    x: clamp(
      position.x > viewport.width / 2 ? position.x - width - 12 : position.x + SIZE + 12,
      12,
      viewport.width - width - 12,
    ),
    y: clamp(position.y + SIZE - height, marginY, viewport.height - height - marginY),
  };
}

function currentViewport() {
  return typeof window === "undefined"
    ? { width: 1200, height: 800 }
    : { width: window.innerWidth, height: window.innerHeight };
}

function storedCompanionPosition(viewport: { width: number; height: number }) {
  const defaultPosition = { x: viewport.width - SIZE - 20, y: viewport.height - SIZE - 20 };
  if (typeof window === "undefined") return defaultPosition;
  let saved: { x: number; y: number; w?: number; h?: number } | null = null;
  try {
    saved = JSON.parse(window.localStorage.getItem(POSITION_KEY) || "null");
  } catch {}
  if (!saved?.w || !saved.h) return defaultPosition;
  // 若旧缓存位于屏幕中上区域容易遮挡主内容，或原本就在右下角，优先回归右下安全角
  if (saved.x > saved.w - SIZE * 2.5 && saved.y > saved.h - SIZE * 2.5) return defaultPosition;
  return {
    x: clamp((saved.x / saved.w) * viewport.width, 16, viewport.width - SIZE - 16),
    y: clamp((saved.y / saved.h) * viewport.height, 84, viewport.height - SIZE - 16),
  };
}

function storedPeekState() {
  if (typeof window === "undefined") return false;
  try {
    const raw = window.localStorage.getItem(PEEK_KEY);
    if (raw === "1") return true;
    if (raw === "0") return false;
    // 移动端默认半隐藏贴边，避免遮挡待办与操作按钮
    return window.innerWidth < 768;
  } catch {
    return false;
  }
}

function storedConversationId() {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(CONVERSATION_KEY);
  } catch {
    return null;
  }
}

const WEEKDAY_CN = ["日", "一", "二", "三", "四", "五", "六"];

function toBeijingWallClock(input: Date | string | number = new Date()) {
  const ts = input instanceof Date ? input.getTime() : typeof input === "number" ? input : Date.parse(String(input));
  if (!Number.isFinite(ts)) return null;
  return new Date(ts + 8 * 3600000);
}

function beijingDateKey(input: Date | string | number = new Date()): string {
  const bj = toBeijingWallClock(input);
  if (!bj) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${bj.getUTCFullYear()}-${pad(bj.getUTCMonth() + 1)}-${pad(bj.getUTCDate())}`;
}

function formatBeijingNow(now: Date = new Date()): string {
  const bj = toBeijingWallClock(now);
  if (!bj) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${bj.getUTCFullYear()}-${pad(bj.getUTCMonth() + 1)}-${pad(bj.getUTCDate())} ${pad(bj.getUTCHours())}:${pad(bj.getUTCMinutes())} 周${WEEKDAY_CN[bj.getUTCDay()]}`;
}

function promptFromContext(context: CompanionContext | null) {
  const liveClock = `当前时间（北京时间）：${formatBeijingNow()}。`;
  if (!context) return liveClock;
  const courses = context.today.courses.length
    ? context.today.courses.map((course) => `${course.courseName}(${course.startTime}-${course.endTime})`).join("、")
    : "今天没有课程";
  const pending = context.today.pendingTasks.length
    ? context.today.pendingTasks.map((task) => task.title).join("、")
    : "暂无待办";
  const plans = context.plans.length
    ? context.plans.map((plan) => `${plan.name}（${plan.progress}%）`).join("、")
    : "暂无计划";
  return `${liveClock}今天是 ${context.date}，周${context.weekday}。${courses}。待办：${pending}。今日已完成 ${context.today.completedCount} 项，专注 ${context.today.focusMinutes} 分钟；昨天完成 ${context.yesterday.completedCount} 项，专注 ${context.yesterday.focusMinutes} 分钟。计划：${plans}。`;
}

function createChatMessage(role: "user" | "assistant", content: string): ChatMessage {
  const createdAt = new Date();
  return {
    id: `${role}-${createdAt.getTime()}-${Math.random().toString(36).slice(2, 8)}`,
    role,
    content,
    createdAt,
  };
}

export function LearningCompanion({ user }: { user: CompanionUser }) {
  const pathname = usePathname();
  const reduceMotion = useReducedMotion();
  const avatar = resolveAvatarSrc({ image: user.image, name: user.name });
  const mounted = useSyncExternalStore(subscribeToHydration, () => true, () => false);
  const [open, setOpen] = useState(false);
  const [peek, setPeek] = useState(storedPeekState);
  const [viewport, setViewport] = useState(currentViewport);
  const [position, setPosition] = useState(() => storedCompanionPosition(currentViewport()));
  const [panelPlacement, setPanelPlacement] = useState({ x: 0, y: 0 });
  const [context, setContext] = useState<CompanionContext | null>(null);
  const [contextLoading, setContextLoading] = useState(true);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [historyLoading, setHistoryLoading] = useState(() => Boolean(storedConversationId()));
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(storedConversationId);
  const [memoryConfirm, setMemoryConfirm] = useState(false);
  const [endingMemory, setEndingMemory] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const viewportRef = useRef(viewport);
  const positionRef = useRef(position);
  const dragRef = useRef<CompanionDrag | null>(null);

  // 全屏工作室与知识库阅读页自带 AI 面板，隐藏悬浮伙伴避免遮挡输入框
  const hiddenOnRoute =
    /^\/plans\/[^/]+\/studio(\/|$)/.test(pathname) ||
    /^\/docs\/[^/]+(\/|$)/.test(pathname);

  useEffect(() => {
    positionRef.current = position;
  }, [position]);

  useEffect(() => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    viewportRef.current = { width, height };
    const updateViewport = () => {
      const next = { width: window.innerWidth, height: window.innerHeight };
      const previous = viewportRef.current;
      setPosition((current) => {
        const nearRight = current.x >= previous.width - SIZE * 3;
        const nearBottom = current.y >= previous.height - SIZE * 3;
        return {
          x: nearRight ? next.width - SIZE - 20 : clamp((current.x / previous.width) * next.width, 16, next.width - SIZE - 16),
          y: nearBottom ? next.height - SIZE - 20 : clamp((current.y / previous.height) * next.height, 84, next.height - SIZE - 16),
        };
      });
      setPanelPlacement((current) => {
        const { width, height, marginY } = panelSizeFor(next);
        if (current.x > next.width - width - 12 || current.y > next.height - height - marginY) {
          return panelPlacementFor(positionRef.current, next);
        }
        return {
          x: clamp(current.x, 12, next.width - width - 12),
          y: clamp(current.y, marginY, next.height - height - marginY),
        };
      });
      viewportRef.current = next;
      setViewport(next);
    };
    window.addEventListener("resize", updateViewport);

    let cancelled = false;
    fetch("/api/companion/context", { cache: "no-store" })
      .then((response) => response.ok ? response.json() : null)
      .then((data) => { if (!cancelled && data) setContext(data); })
      .catch(() => {})
      .finally(() => { if (!cancelled) setContextLoading(false); });

    const savedConversation = storedConversationId();
    if (savedConversation) {
      fetch(`/api/conversations/${savedConversation}`, { cache: "no-store" })
        .then((response) => {
          if (!response.ok) throw new Error("history");
          return response.json();
        })
        .then((data) => {
          if (cancelled) return;
          const rawList = (data.messages || []) as { id: string; role: "user" | "assistant"; content: string; createdAt: string }[];
          const lastMsg = rawList[rawList.length - 1];
          const convDay = beijingDateKey(lastMsg?.createdAt ?? data.conversation?.updatedAt ?? "");
          const todayDay = beijingDateKey(new Date());
          if (convDay && todayDay && convDay !== todayDay) {
            try { window.localStorage.removeItem(CONVERSATION_KEY); } catch {}
            setConversationId(null);
            setMessages([]);
            return;
          }
          setConversationId(savedConversation);
          setMessages(rawList.map((message) => ({
            id: message.id,
            role: message.role,
            content: message.content,
            createdAt: new Date(message.createdAt),
          })));
        })
        .catch(() => {
          if (cancelled) return;
          window.localStorage.removeItem(CONVERSATION_KEY);
          setConversationId(null);
        })
        .finally(() => { if (!cancelled) setHistoryLoading(false); });
    }
    return () => {
      cancelled = true;
      window.removeEventListener("resize", updateViewport);
    };
  }, []);

  useEffect(() => {
    if (!mounted) return;
    try {
      window.localStorage.setItem(POSITION_KEY, JSON.stringify({ ...position, w: viewport.width, h: viewport.height }));
      window.localStorage.setItem(PEEK_KEY, peek ? "1" : "0");
    } catch {}
  }, [mounted, position, peek, viewport]);

  useEffect(() => {
    if (open) panelRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        setMemoryConfirm(false);
        requestAnimationFrame(() => triggerRef.current?.focus());
        return;
      }
      if (event.key === "Tab" && panelRef.current) {
        const focusable = panelRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), textarea:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
        );
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, open, loading]);

  function startDrag(event: ReactPointerEvent<HTMLButtonElement>, target: "bubble" | "panel") {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const nextDrag = {
      target,
      x: event.clientX,
      y: event.clientY,
      panelX: panelPlacement.x,
      panelY: panelPlacement.y,
      bubbleX: position.x,
      bubbleY: position.y,
      moved: false,
    };
    dragRef.current = nextDrag;
  }

  function moveDrag(event: ReactPointerEvent<HTMLButtonElement>) {
    const current = dragRef.current;
    if (!current) return;
    const dx = event.clientX - current.x;
    const dy = event.clientY - current.y;
    const moved = current.moved || Math.abs(dx) + Math.abs(dy) > 4;
    const nextDrag = { ...current, moved };
    dragRef.current = nextDrag;
    if (!moved) return;
    if (current.target === "panel") {
      const { width: panelWidth, height: panelHeight, marginY } = panelSizeFor(viewport);
      const x = clamp(current.panelX + dx, 12, viewport.width - panelWidth - 12);
      const y = clamp(current.panelY + dy, marginY, viewport.height - panelHeight - marginY);
      setPanelPlacement({ x, y });
      setPosition({
        x: clamp(current.bubbleX + x - current.panelX, 12, viewport.width - SIZE - 12),
        y: clamp(current.bubbleY + y - current.panelY, 12, viewport.height - SIZE - 12),
      });
    } else {
      setPosition({
        x: clamp(current.bubbleX + dx, 12, viewport.width - SIZE - 12),
        y: clamp(current.bubbleY + dy, 12, viewport.height - SIZE - 12),
      });
    }
  }

  function endDrag(event: ReactPointerEvent<HTMLButtonElement>) {
    const current = dragRef.current;
    if (!current) return;
    event.currentTarget.releasePointerCapture(event.pointerId);
    dragRef.current = null;
    if (!current.moved && current.target === "bubble") {
      if (open) {
        setOpen(false);
        setMemoryConfirm(false);
      } else {
        openCompanion();
      }
    }
  }

  async function loadContext() {
    setContextLoading(true);
    try {
      const response = await fetch("/api/companion/context", { cache: "no-store" });
      if (response.ok) setContext(await response.json());
    } catch {} finally {
      setContextLoading(false);
    }
  }

  function openCompanion() {
    setPeek(false);
    if (!open) setPanelPlacement(panelPlacementFor(position, viewportRef.current));
    setOpen(true);
    void loadContext();
  }

  function closeCompanion() {
    setOpen(false);
    setMemoryConfirm(false);
  }

  async function endCompanionMemory() {
    if (endingMemory) return;
    setEndingMemory(true);
    abortRef.current?.abort();
    try {
      if (conversationId) {
        const response = await fetch(`/api/conversations?id=${encodeURIComponent(conversationId)}`, {
          method: "DELETE",
        });
        if (!response.ok) throw new Error("这次对话暂时没能结束");
      }
      setMessages([]);
      setConversationId(null);
      setInput("");
      setMemoryConfirm(false);
      try { window.localStorage.removeItem(CONVERSATION_KEY); } catch {}
      toast.success("这次对话已结束，下次会从新的话题开始。");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "这次对话暂时没能结束");
    } finally {
      setEndingMemory(false);
    }
  }

  async function send(text = input) {
    const content = text.trim();
    if (!content || loading) return;
    setInput("");
    if (!open) openCompanion();
    const todayDay = beijingDateKey(new Date());
    const lastMessage = messages[messages.length - 1];
    const lastMsgDay = lastMessage ? beijingDateKey(lastMessage.createdAt) : "";
    const isCrossDay = Boolean(lastMsgDay && todayDay && lastMsgDay !== todayDay);
    const baseMessages = isCrossDay ? [] : messages;
    const activeConversationId = isCrossDay ? null : conversationId;
    if (isCrossDay) {
      setConversationId(null);
      try { window.localStorage.removeItem(CONVERSATION_KEY); } catch {}
    }
    if (context && todayDay && context.date !== todayDay) {
      void loadContext();
    }
    const userMessage = createChatMessage("user", content);
    const assistantMessage = createChatMessage("assistant", "");
    const history = [...baseMessages, userMessage];
    setMessages([...history, assistantMessage]);
    setLoading(true);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const response = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          messages: history.slice(-8).map(({ role, content: textContent }) => ({ role, content: textContent })),
          conversationId: activeConversationId ?? undefined,
          studioContext: { kind: "companion", document: promptFromContext(context) },
        }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null) as { error?: string } | null;
        throw new Error(data?.error ?? "伙伴暂时没有回应");
      }
      const nextConversationId = response.headers.get("X-Conversation-Id");
      if (nextConversationId) {
        setConversationId(nextConversationId);
        try { window.localStorage.setItem(CONVERSATION_KEY, nextConversationId); } catch {}
      }
      const reader = response.body?.getReader();
      if (!reader) throw new Error("浏览器不支持流式读取");
      const decoder = new TextDecoder();
      const chunks: string[] = [];
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(decoder.decode(value, { stream: true }));
        const partial = chunks.join("");
        setMessages((current) => current.map((message) => message.id === assistantMessage.id ? { ...message, content: partial } : message));
      }
      const answer = chunks.join("");
      if (!answer.trim()) throw new Error("伙伴没有返回内容");
    } catch (error) {
      setMessages((current) => current.filter((message) => message.id !== assistantMessage.id));
      if ((error as Error).name !== "AbortError") toast.error(error instanceof Error ? error.message : "伙伴暂时没有回应");
    } finally {
      abortRef.current = null;
      setLoading(false);
    }
  }

  if (!mounted || hiddenOnRoute) return null;

  const { width: panelWidth, height: panelHeight } = panelSizeFor(viewport);
  const suggestions = context?.suggestions ?? ["回顾一下昨天", "今天先做什么", "帮我安排今晚", "问我一个问题"];
  const summary = context
    ? `今天 · 周${context.weekday}`
    : contextLoading
      ? "正在读取今天的学习节奏…"
      : "今天的数据暂时没读到";
  const metric = (value: number | undefined) => (context ? (value ?? 0) : "—");

  return (
    <div className="learning-companion">
      <AnimatePresence>
        {open && (
          <motion.section
            key="companion-dialog"
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label="学习伙伴"
            tabIndex={-1}
            initial={reduceMotion ? false : { opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 10 }}
            transition={{ type: "spring", stiffness: 380, damping: 32 }}
            style={{ left: panelPlacement.x, top: panelPlacement.y, width: panelWidth, height: panelHeight }}
            className="learning-companion-panel fixed z-[55] flex min-h-0 flex-col overflow-hidden rounded-2xl outline-none"
          >
            <header className="companion-header flex shrink-0 items-center gap-2 border-b border-border/40 px-3.5 py-2.5">
              <span className="relative">
                <Image src={avatar.src} alt="" width={64} height={64} className="size-8 rounded-full object-cover ring-1 ring-border" />
                <span
                  className={`absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 border-[var(--theme-background)] ${
                    loading ? "animate-pulse bg-primary" : "bg-emerald-500"
                  }`}
                />
              </span>
              <div className="companion-header-copy min-w-0 flex-1">
                <p className="text-[13px] font-semibold text-foreground">学习伙伴</p>
                <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
                  {loading ? "正在思考回复…" : "对话自动保存"}
                </p>
              </div>
              <button
                type="button"
                onPointerDown={(event) => startDrag(event, "panel")}
                onPointerMove={moveDrag}
                onPointerUp={endDrag}
                aria-label="拖动学习伙伴"
                title="拖动面板"
                className="companion-icon-button flex size-9 shrink-0 touch-none cursor-grab items-center justify-center rounded-lg text-muted-foreground hover:bg-foreground/8 hover:text-foreground active:cursor-grabbing"
              >
                <DotsSixVertical className="size-4" weight="bold" />
              </button>
              {(conversationId || messages.length > 0) && (
                <button
                  type="button"
                  onClick={() => setMemoryConfirm((value) => !value)}
                  aria-label="结束这次对话"
                  aria-pressed={memoryConfirm}
                  title="结束这次对话"
                  className="companion-icon-button flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-foreground/8 hover:text-foreground"
                >
                  <ArrowCounterClockwise className="size-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  closeCompanion();
                  setPeek(true);
                }}
                aria-label="半隐藏伙伴"
                title="收起至右侧边缘"
                className="companion-icon-button flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-foreground/8 hover:text-foreground"
              >
                <ArrowRight className="size-4" />
              </button>
              <button
                type="button"
                onClick={closeCompanion}
                aria-label="关闭学习伙伴"
                className="companion-icon-button flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-foreground/8 hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </header>

            {memoryConfirm && (
              <div className="mx-3 mt-2 flex shrink-0 items-start gap-2 rounded-xl border border-amber-600/25 bg-amber-500/10 px-3 py-2.5">
                <WarningCircle className="mt-0.5 size-4 shrink-0 text-[var(--status-warning)]" weight="duotone" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-foreground">结束这次对话？</p>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">伙伴会忘掉这段聊天，但课程、计划和统计不会受影响。</p>
                  <div className="mt-2 flex gap-1.5">
                    <button type="button" onClick={() => setMemoryConfirm(false)} className="min-h-9 rounded-lg px-3 py-1.5 text-xs text-muted-foreground hover:bg-foreground/8">
                      先保留
                    </button>
                    <button type="button" onClick={() => void endCompanionMemory()} disabled={endingMemory} className="min-h-9 rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50">
                      {endingMemory ? "正在结束…" : "结束并清空"}
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="shrink-0 px-3 pt-3">
              <div className="companion-summary rounded-xl border px-3 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-foreground">{summary}</span>
                  <span className="text-xs text-muted-foreground">{context?.today.completedCount ?? 0} 项已完成</span>
                </div>
                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5"><CalendarBlank className="size-3.5 text-primary" weight="duotone" /><strong className="font-semibold tabular-nums text-foreground">{metric(context?.today.courses.length)}</strong> 门课程</span>
                  <span className="flex items-center gap-1.5"><ListChecks className="size-3.5 text-primary" weight="duotone" /><strong className="font-semibold tabular-nums text-foreground">{metric(context?.today.pendingCount)}</strong> 项待办</span>
                  <span className="flex items-center gap-1.5"><ClockCountdown className="size-3.5 text-primary" weight="duotone" /><strong className="font-semibold tabular-nums text-foreground">{metric(context?.today.focusMinutes)}</strong> 分钟专注</span>
                </div>
                <p className="mt-2 border-t border-border/30 pt-2 text-xs text-muted-foreground">
                  昨天完成 {context?.yesterday.completedCount ?? 0} 项 · 专注 {context?.yesterday.focusMinutes ?? 0} 分钟
                </p>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {suggestions.slice(0, 2).map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => void send(suggestion)}
                    disabled={loading}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-primary/25 bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary transition hover:bg-primary/16 disabled:opacity-50"
                  >
                    <ChatCircleDots className="size-3.5" weight="duotone" />
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>

            <div ref={scrollRef} aria-live="polite" className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-3">
              {historyLoading ? (
                <div className="flex h-full items-center justify-center"><div className="size-5 animate-spin rounded-full border-2 border-primary/25 border-t-primary" /></div>
              ) : messages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center px-5 text-center">
                  <div className="relative">
                    <span className="absolute inset-0 rounded-full bg-primary/15 blur-xl" />
                    <Image src={avatar.src} alt="" width={64} height={64} className="relative size-14 rounded-full object-cover ring-2 ring-white/55 shadow-lg shadow-primary/15" />
                    <span className="absolute -bottom-1 -right-1 flex size-6 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm"><ChatCircleDots className="size-3.5" weight="fill" /></span>
                  </div>
                  <p className="mt-3 text-sm font-medium text-foreground">今天想先做哪件事？</p>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">我可以和你一起回顾昨天、梳理今天安排，也可以随时聊聊。</p>
                </div>
              ) : (
                messages.map((message) => <MessageBubble key={message.id} message={message} />)
              )}
            </div>

            <form onSubmit={(event) => { event.preventDefault(); void send(); }} className="shrink-0 border-t border-border/35 p-2.5">
              <div className="companion-message-input flex items-end gap-2 rounded-xl border border-border/50 p-1.5 pl-3">
                <textarea
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey) {
                      event.preventDefault();
                      void send();
                    }
                  }}
                  rows={1}
                  placeholder="和伙伴说点什么…"
                  disabled={loading}
                  className="max-h-24 min-h-9 flex-1 resize-none bg-transparent py-2 text-[13px] leading-5 text-foreground outline-none placeholder:text-muted-foreground"
                />
                {loading ? (
                  <button type="button" onClick={() => abortRef.current?.abort()} aria-label="停止回复" className="companion-icon-button flex size-9 shrink-0 items-center justify-center rounded-lg bg-foreground/8 text-muted-foreground hover:text-foreground">
                    <Stop className="size-3.5" weight="fill" />
                  </button>
                ) : (
                  <button type="submit" disabled={!input.trim()} aria-label="发送" className="companion-icon-button flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground disabled:opacity-40">
                    <PaperPlaneTilt className="size-3.5" weight="fill" />
                  </button>
                )}
              </div>
              <p className="companion-footer-note mt-1.5 px-1 text-[11px] text-muted-foreground">对话仅保存在学习伙伴中，不会改动你的课程与计划</p>
            </form>
          </motion.section>
        )}
      </AnimatePresence>

      {peek ? (
        <button
          ref={triggerRef}
          type="button"
          onClick={openCompanion}
          aria-label="展开学习伙伴"
          style={{ top: clamp(position.y, 88, viewport.height - SIZE - 20), width: 40, height: SIZE }}
          className="fixed right-0 z-[35] flex items-center justify-start overflow-hidden rounded-l-full border border-r-0 border-border bg-[var(--surface-elevated)] pl-1 shadow-lg backdrop-blur-xl transition-transform hover:-translate-x-1"
        >
          <Image src={avatar.src} alt="" width={56} height={56} className="size-11 max-w-none rounded-full object-cover" />
          <span className="sr-only">展开学习伙伴</span>
        </button>
      ) : !open ? (
        <div
          style={{ left: position.x, top: position.y }}
          className="group fixed z-[35]"
        >
          <button
            ref={triggerRef}
            type="button"
            aria-label="打开学习伙伴"
            aria-expanded={false}
            onPointerDown={(event) => startDrag(event, "bubble")}
            onPointerMove={moveDrag}
            onPointerUp={endDrag}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                openCompanion();
              }
            }}
            className="relative flex size-[54px] touch-none cursor-grab items-center justify-center rounded-full border-2 border-white/75 bg-[var(--surface-elevated)] shadow-lg shadow-primary/20 backdrop-blur-xl transition-transform hover:scale-105 active:cursor-grabbing active:scale-95"
          >
            <Image src={avatar.src} alt="" width={54} height={54} draggable={false} className="size-12 rounded-full object-cover" />
            <span className="absolute -right-0.5 -top-0.5 flex size-4.5 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
              <Sparkle className="size-2.5" weight="fill" />
            </span>
            <span className="absolute bottom-0 right-0 size-2.5 rounded-full border-2 border-white bg-emerald-500" />
          </button>
          {/* 快捷贴边收起小钮：悬停时出现，一键让位不挡内容 */}
          <button
            type="button"
            onClick={() => setPeek(true)}
            aria-label="收起学习伙伴到边缘"
            title="收起到右侧边缘"
            className="absolute -left-2 -top-2 flex size-6 items-center justify-center rounded-full border border-border bg-[var(--surface-elevated)] text-muted-foreground opacity-0 shadow-md transition hover:text-foreground group-hover:opacity-100 focus-visible:opacity-100"
          >
            <ArrowRight className="size-3" />
          </button>
        </div>
      ) : null}
    </div>
  );
}

"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Brain,
  CaretLeft,
  ChatsCircle,
  Files,
  MagicWand,
  PaperPlaneTilt,
  Plus,
  Sparkle,
  Stop,
  Trash,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { MessageBubble } from "@/components/ai/message-bubble";
import { PaletteSwitch } from "@/components/campus/palette-switch";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { KnowledgeBase } from "./knowledge-base";
import type { ChatMessage } from "@/types";
import { useSceneCopy } from "@/context/scene-context";

interface Conversation {
  id: string;
  title: string;
  updatedAt: string;
}

type MobilePanel = "history" | "chat" | "knowledge";

// 计划生成直接在对话框里和 AI 说，右侧只保留知识库
const quickPrompts = [
  { label: "拆解本周目标", prompt: "根据我的学习情况，帮我拆解本周最重要的三个目标。" },
  { label: "生成学习计划", prompt: "为我制定一个 7 天学习计划，目标是：" },
  { label: "复盘最近进度", prompt: "结合我最近的打卡和计划，指出进展、风险和下一步。" },
];

function timeAgo(value: string) {
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000));
  if (minutes < 1) return "刚刚";
  if (minutes < 60) return `${minutes} 分钟前`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)} 小时前`;
  return `${Math.floor(minutes / 1440)} 天前`;
}

export function RainforestExplorer({ initialPlanner = false }: { initialPlanner?: boolean }) {
  const router = useRouter();
  const { explorerTitle, explorerSubtitle } = useSceneCopy();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  // 从「新建计划」跳转（/agent?new=1 → initialPlanner）时预填目标提示
  const [input, setInput] = useState(initialPlanner ? "为我制定一个 7 天学习计划，目标是：" : "");
  const [mobilePanel, setMobilePanel] = useState<MobilePanel>("chat");
  const [loading, setLoading] = useState(false);
  const [deepThink, setDeepThink] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const nearBottomRef = useRef(true);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const loadedRef = useRef(false);
  const initialMsgCountRef = useRef<number>(0);

  // 记录用户是否贴底：AI 生成时上滑查看历史不被拉回，只有贴近底部才自动跟随
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onScroll = () => {
      nearBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (nearBottomRef.current) bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // 从「新建计划」跳转过来（initialPlanner）→ 聚焦输入框（状态已由 initialPlanner 初始化）
  useEffect(() => {
    if (!initialPlanner) return;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => inputRef.current?.focus());
    });
  }, [initialPlanner]);

  // 离开旧对话前更新标题
  const updateTitleIfNeeded = useCallback(async () => {
    if (!activeId) return;
    if (messages.length <= initialMsgCountRef.current) return;
    fetch(`/api/conversations/${activeId}/title`, { method: "PATCH" })
      .then((res) => res.json())
      .then((data) => {
        if (data.skipped) return;
        setConversations((prev) =>
          prev.map((c) => (c.id === activeId ? { ...c, title: data.title } : c))
        );
      })
      .catch((err) => console.error("[Title] 更新失败:", err));
  }, [activeId, messages.length]);

  const loadConversation = useCallback(async (id: string) => {
    // 离开旧对话前更新标题
    await updateTitleIfNeeded();

    const response = await fetch(`/api/conversations/${id}`);
    if (!response.ok) return;
    const data = await response.json();
    setMessages(
      data.messages.map((message: { id: string; role: "user" | "assistant"; content: string; createdAt: string }) => ({
        ...message,
        createdAt: new Date(message.createdAt),
      }))
    );
    setActiveId(id);
    initialMsgCountRef.current = data.messages.length;
    setMobilePanel("chat");
  }, [updateTitleIfNeeded]);

  const refreshConversations = useCallback(async (selectLatest = false) => {
    const response = await fetch("/api/conversations");
    if (!response.ok) return;
    const data = await response.json();
    const list = (data.conversations ?? []) as Conversation[];
    setConversations(list);
    if (selectLatest && list[0]) await loadConversation(list[0].id);
  }, [loadConversation]);

  useEffect(() => {
    if (loadedRef.current) return;
    loadedRef.current = true;
    void refreshConversations(true);
  }, [refreshConversations]);

  function startNewConversation() {
    // 离开旧对话前更新标题
    updateTitleIfNeeded();
    setActiveId(null);
    setMessages([]);
    initialMsgCountRef.current = 0;
    setMobilePanel("chat");
  }

  async function deleteConversation(id: string) {
    const response = await fetch(`/api/conversations?id=${id}`, { method: "DELETE" });
    if (!response.ok) return toast.error("删除对话失败");
    setConversations((current) => current.filter((item) => item.id !== id));
    if (activeId === id) startNewConversation();
    toast.success("对话已删除");
  }

  function applyPrompt(prompt: string) {
    setInput(prompt);
    setMobilePanel("chat");
  }

  async function sendMessage() {
    const content = input.trim();
    if (!content || loading) return;
    setInput("");
    setLoading(true);
    requestAnimationFrame(() => inputRef.current?.focus());

    const userMessage: ChatMessage = { id: `temp-${Date.now()}`, role: "user", content, createdAt: new Date() };
    const assistantId = `assistant-${Date.now()}`;
    const placeholder: ChatMessage = { id: assistantId, role: "assistant", content: "", createdAt: new Date() };
    const nextMessages = [...messages, userMessage];
    setMessages([...nextMessages, placeholder]);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          messages: nextMessages.slice(-40).map(({ role, content: text }) => ({ role, content: text })),
          conversationId: activeId,
          deepThink,
        }),
      });
      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error ?? "获取回复失败");
      }
      const newId = response.headers.get("X-Conversation-Id");
      const reader = response.body?.getReader();
      if (!reader) throw new Error("浏览器不支持流式读取");
      const decoder = new TextDecoder();
      let accumulated = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        accumulated += decoder.decode(value, { stream: true });
        setMessages((current) => current.map((item) => item.id === assistantId ? { ...item, content: accumulated } : item));
      }
      if (newId) setActiveId(newId);
      await refreshConversations();
    } catch (error) {
      setMessages((current) => current.filter((item) => item.id !== assistantId));
      if ((error as Error).name !== "AbortError") toast.error(error instanceof Error ? error.message : "AI 回复失败");
    } finally {
      abortRef.current = null;
      setLoading(false);
    }
  }

  function stopMessage() {
    abortRef.current?.abort();
    setLoading(false);
  }

  return (
    <div className="rainforest-workbench--page w-full text-foreground">
      <aside className={cn("rainforest-panel rainforest-panel--left", mobilePanel !== "history" && "rainforest-panel--mobile-hidden")}>
        <div className="flex h-16 items-center gap-3 border-b border-border/70 px-4">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-xs">
            <Sparkle className="size-4" weight="fill" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-foreground">{explorerTitle}</p>
            <p className="truncate text-xs text-muted-foreground">{explorerSubtitle}</p>
          </div>
        </div>
        <div className="p-3">
          <Button
            onClick={startNewConversation}
            className="h-10 w-full justify-start gap-2 rounded-xl border border-border bg-foreground/[0.04] text-foreground hover:bg-foreground/[0.08]"
            variant="ghost"
          >
            <Plus weight="bold" /> 新建对话
          </Button>
        </div>
        <div className="px-3 pb-2">
          <p className="px-2 text-xs font-semibold text-muted-foreground">快速开始</p>
        </div>
        <div className="space-y-1 px-3">
          {quickPrompts.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => applyPrompt(item.prompt)}
              className="flex min-h-10 w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-foreground/85 transition hover:bg-foreground/[0.06] hover:text-foreground"
            >
              <MagicWand className="size-4 shrink-0 text-primary" />
              {item.label}
            </button>
          ))}
        </div>
        <div className="mt-4 flex items-center justify-between px-5 pb-2">
          <p className="text-xs font-semibold text-muted-foreground">最近对话</p>
          <span className="text-xs tabular-nums text-muted-foreground">{conversations.length}</span>
        </div>
        <div className="thin-scrollbar min-h-0 flex-1 overflow-y-auto px-3 pb-4">
          {conversations.length === 0 ? (
            <p className="px-2 py-6 text-center text-xs text-muted-foreground">暂无历史对话</p>
          ) : (
            conversations.map((conversation) => (
              <div
                key={conversation.id}
                className={cn(
                  "group mb-1 flex items-center rounded-xl transition-colors",
                  activeId === conversation.id ? "bg-primary/12" : "hover:bg-foreground/[0.05]",
                )}
              >
                <button
                  type="button"
                  onClick={() => loadConversation(conversation.id)}
                  className="min-w-0 flex-1 px-3 py-2 text-left"
                >
                  <p className={cn("truncate text-xs font-medium", activeId === conversation.id ? "text-primary" : "text-foreground")}>
                    {conversation.title}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">{timeAgo(conversation.updatedAt)}</p>
                </button>
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <button
                        type="button"
                        onClick={() => deleteConversation(conversation.id)}
                        aria-label={`删除对话：${conversation.title}`}
                        className="mr-1.5 flex size-8 items-center justify-center rounded-lg text-muted-foreground opacity-0 transition hover:bg-rose-500/12 hover:text-[var(--status-danger)] group-hover:opacity-100 focus-visible:opacity-100"
                      />
                    }
                  >
                    <Trash className="size-3.5" />
                  </TooltipTrigger>
                  <TooltipContent>删除对话</TooltipContent>
                </Tooltip>
              </div>
            ))
          )}
        </div>
      </aside>

      <main className={cn("rainforest-panel rainforest-panel--center", mobilePanel !== "chat" && "rainforest-panel--mobile-hidden")}>
        <header className="flex h-16 shrink-0 items-center justify-between border-b border-border/70 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Tooltip>
              <TooltipTrigger
                render={
                  <button
                    type="button"
                    onClick={() => router.back()}
                    aria-label="返回上一页"
                    className="flex size-10 items-center justify-center rounded-xl border border-border/70 bg-foreground/[0.04] text-foreground transition hover:bg-foreground/[0.08]"
                  />
                }
              >
                <CaretLeft className="size-4" weight="bold" />
              </TooltipTrigger>
              <TooltipContent>返回</TooltipContent>
            </Tooltip>
            <div>
              <h1 className="text-sm font-semibold text-foreground">学习对话</h1>
              <p className="text-xs text-muted-foreground">基于当前课表、待办与计划提供建议</p>
            </div>
          </div>
          <PaletteSwitch />
        </header>
        <div ref={scrollRef} className="thin-scrollbar min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-7">
          {messages.length === 0 ? (
            <div className="mx-auto flex h-full max-w-xl flex-col items-center justify-center text-center">
              <div className="relative flex size-14 items-center justify-center rounded-2xl border border-primary/25 bg-primary/12 text-primary">
                <Sparkle className="size-6" weight="fill" />
              </div>
              <h2 className="mt-5 text-xl font-semibold text-foreground">今天想一起整理什么？</h2>
              <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
                我可以结合你的课表与任务进度，协助梳理知识点、复盘节奏或草拟可执行的学习计划。
              </p>
              <div className="mt-6 grid w-full gap-2.5 sm:grid-cols-3">
                {quickPrompts.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => applyPrompt(item.prompt)}
                    className="min-h-11 rounded-xl border border-border bg-[var(--surface-panel-bg)] px-3.5 py-3 text-xs font-medium text-foreground shadow-xs transition hover:-translate-y-0.5 hover:border-primary/45 hover:text-primary"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto max-w-3xl space-y-5">
              {messages.map((message) => (
                <MessageBubble key={message.id} message={message} />
              ))}
              <div ref={bottomRef} />
            </div>
          )}
        </div>
        <div className="border-t border-border/70 bg-[var(--surface-elevated)]/65 p-3 backdrop-blur-xl sm:p-4">
          <div className="mx-auto max-w-3xl rounded-2xl border border-border bg-[var(--surface-elevated)] p-2 shadow-sm transition-colors focus-within:border-primary/55">
            <Textarea
              ref={inputRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  void sendMessage();
                }
              }}
              placeholder="输入学习问题，或说说你当前卡在哪里…"
              aria-label="输入学习问题"
              className="max-h-40 min-h-16 resize-none overflow-y-auto border-0 bg-transparent px-2.5 text-sm text-foreground shadow-none placeholder:text-muted-foreground focus-visible:ring-0"
              disabled={loading}
            />
            <div className="flex items-center justify-between gap-2 px-1 pt-1">
              <span className="text-xs text-muted-foreground">不提供联网检索，仅结合当前学习记录回答</span>
              <div className="flex items-center gap-1.5">
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <button
                        type="button"
                        onClick={() => setDeepThink((value) => !value)}
                        aria-label={deepThink ? "关闭深度思考" : "开启深度思考"}
                        aria-pressed={deepThink}
                        className={cn(
                          "flex size-9 items-center justify-center rounded-xl transition",
                          deepThink
                            ? "bg-primary/15 text-primary"
                            : "text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground",
                        )}
                      />
                    }
                  >
                    <Brain className="size-4" weight={deepThink ? "fill" : "regular"} />
                  </TooltipTrigger>
                  <TooltipContent>深度思考模式</TooltipContent>
                </Tooltip>
                <Button
                  size="icon"
                  aria-label={loading ? "停止回复" : "发送消息"}
                  onClick={loading ? stopMessage : sendMessage}
                  disabled={!loading && !input.trim()}
                  className="size-9 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90"
                >
                  {loading ? <Stop weight="fill" /> : <PaperPlaneTilt weight="fill" />}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </main>

      <aside className={cn("rainforest-panel rainforest-panel--right", mobilePanel !== "knowledge" && "rainforest-panel--mobile-hidden")}>
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-border/70 px-4">
          <div className="flex items-center gap-2">
            <Files className="size-4 text-primary" weight="duotone" />
            <span className="text-sm font-semibold text-foreground">知识库</span>
          </div>
          <span className="rounded-full border border-border bg-foreground/[0.04] px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
            只读预览
          </span>
        </div>
        <div className="thin-scrollbar min-h-0 flex-1 overflow-y-auto" key="knowledge">
          <div className="rainforest-panel-content">
            <KnowledgeBase />
          </div>
        </div>
      </aside>

      <nav aria-label="助手面板切换" className="rainforest-mobile-nav lg:hidden">
        {(
          [
            { key: "history", label: "记录", icon: ChatsCircle },
            { key: "chat", label: "对话", icon: Sparkle },
            { key: "knowledge", label: "知识库", icon: Files },
          ] as const
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setMobilePanel(item.key)}
            className={cn(
              "font-medium transition-colors",
              mobilePanel === item.key ? "!text-primary font-semibold" : "!text-muted-foreground",
            )}
          >
            <item.icon weight={mobilePanel === item.key ? "fill" : "regular"} />
            <span>{item.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}

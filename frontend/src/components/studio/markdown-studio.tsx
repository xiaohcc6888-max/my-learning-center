"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { useRouter } from "next/navigation";
import {
  CaretLeft,
  ChatCircleText,
  CheckCircle,
  DotsSixVertical,
  DownloadSimple,
  Eye,
  List,
  PencilSimple,
  Sliders,
  Spinner,
  WarningCircle,
} from "@phosphor-icons/react";
import { EditorPane, type EditorPaneHandle, type EditorPaneMode } from "./editor-pane";
import { OutlinePanel } from "./outline-panel";
import { AiChatPanel } from "./ai-chat-panel";
import { extractHeadings } from "@/lib/studio/outline";
import { PaletteSwitch } from "@/components/campus/palette-switch";

export interface MarkdownStudioDocument {
  id: string;
  title: string;
  content: string;
}

export interface MarkdownStudioProps {
  document: MarkdownStudioDocument;
  onSave: (content: string) => Promise<void>;
  backHref: string;
  backLabel?: string;
  backNavigation?: "push" | "replace";
  onRename?: (title: string) => Promise<void>;
  /** 文档有改动时，返回前触发的一次性后台动作。 */
  onExit?: () => Promise<void>;
  ai?: {
    context?: Record<string, string>;
  };
  /** 新建计划跳转（?focusAi=1）：进入后自动聚焦离线整理输入框 */
  autoFocusAi?: boolean;
  readOnly?: boolean;
  /** 进入时的默认视图模式；缺省沿用 readOnly ? 专注阅读 : 左右对照 */
  defaultMode?: EditorPaneMode;
}

type SaveState = "saved" | "dirty" | "saving" | "error";
type PanelKey = "outline" | "editor" | "ai";

const SAVE_DEBOUNCE_MS = 1200;
const AI_PANEL_WIDTH = 380;
const AI_PANEL_EXPANDED_WIDTH = 640;

export function MarkdownStudio({
  document,
  onSave,
  backHref,
  backLabel = "返回",
  backNavigation = "push",
  onRename,
  onExit,
  ai,
  autoFocusAi = false,
  readOnly = false,
  defaultMode,
}: MarkdownStudioProps) {
  const aiEnabled = !readOnly && Boolean(ai);
  const router = useRouter();
  const [content, setContent] = useState(document.content);
  const [mode, setMode] = useState<EditorPaneMode>(defaultMode ?? (readOnly ? "focus" : "split"));
  const [outlineOpen, setOutlineOpen] = useState(true);
  const [aiOpen, setAiOpen] = useState(aiEnabled);
  const [aiExpanded, setAiExpanded] = useState(false);
  const [selectedQuote, setSelectedQuote] = useState<string | null>(null);

  const [popoverOpen, setPopoverOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  /* 移动端 Popover 点击外部自动关闭 */
  useEffect(() => {
    if (!popoverOpen) return;
    function onDocClick(e: MouseEvent) {
      if (!popoverRef.current) return;
      if (popoverRef.current.contains(e.target as Node)) return;
      setPopoverOpen(false);
    }
    window.addEventListener("mousedown", onDocClick);
    return () => window.removeEventListener("mousedown", onDocClick);
  }, [popoverOpen]);
  const [panelOrder, setPanelOrder] = useState<PanelKey[]>(
    aiEnabled ? ["outline", "editor", "ai"] : ["outline", "editor"]
  );
  const panelOrderRef = useRef(panelOrder);
  const panelElRefs = useRef<Partial<Record<PanelKey, HTMLElement | null>>>({});
  const firstRectsRef = useRef<Partial<Record<PanelKey, DOMRect | null>>>({});
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [renaming, setRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState(document.title);
  const [mobileTab, setMobileTab] = useState<"outline" | "doc" | "ai">(
    autoFocusAi ? "ai" : "doc"
  );
  const editorRef = useRef<EditorPaneHandle>(null);

  const contentRef = useRef(document.content);
  const dirtyRef = useRef(false);
  const timerRef = useRef<number | null>(null);
  const onSaveRef = useRef(onSave);
  const saveQueueRef = useRef<Promise<boolean>>(Promise.resolve(true));
  useEffect(() => {
    onSaveRef.current = onSave;
  });

  const doSave = useCallback(() => {
    const snapshot = contentRef.current;
    setSaveState("saving");
    const save = async () => {
      try {
        await onSaveRef.current(snapshot);
        dirtyRef.current = contentRef.current !== snapshot;
        setSaveState(dirtyRef.current ? "dirty" : "saved");
        return true;
      } catch {
        dirtyRef.current = true;
        setSaveState("error");
        return false;
      }
    };
    saveQueueRef.current = saveQueueRef.current.then(save, save);
    return saveQueueRef.current;
  }, []);

  const handleChange = useCallback(
    (markdown: string) => {
      contentRef.current = markdown;
      dirtyRef.current = true;
      setContent(markdown);
      setSaveState("dirty");
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      timerRef.current = window.setTimeout(() => {
        void doSave();
      }, SAVE_DEBOUNCE_MS);
    },
    [doSave]
  );

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
      if (dirtyRef.current) {
        void saveQueueRef.current.then(() => onSaveRef.current(contentRef.current)).catch(() => {});
      }
    };
  }, []);

  const headings = useMemo(() => extractHeadings(content), [content]);

  const handleNavigate = useCallback((heading: { text: string }) => {
    editorRef.current?.scrollToHeading(heading.text);
    setMobileTab("doc");
  }, []);

  // 框选文字后打开 AI 面板，并把选中文字作为引用带入对话。
  const handleSelectionAction = useCallback((text: string) => {
    if (!aiEnabled) return;
    setSelectedQuote(text);
    setAiOpen(true);
    setMobileTab("ai");
  }, [aiEnabled]);

  const handleAiStreamEnd = useCallback(async () => {
    const refId = ai?.context?.refId;
    if (!refId) return;
    const endpoint = ai.context?.kind === "plan" ? `/api/plans/${refId}` : `/api/documents/${refId}`;
    const response = await fetch(endpoint);
    if (!response.ok) return;
    const data = await response.json();
    const nextContent = ai.context?.kind === "plan" ? data.document : data.document?.content;
    if (typeof nextContent === "string") {
      contentRef.current = nextContent;
      setContent(nextContent);
      dirtyRef.current = false;
      setSaveState("saved");
    }
  }, [ai]);

  // 返回：有未保存改动 → 直接保存后离开；后台动作不阻塞跳转。
  const handleBack = useCallback(async () => {
    const changed = contentRef.current !== document.content;
    if (changed) {
      const saved = dirtyRef.current ? await doSave() : await saveQueueRef.current;
      if (!saved) return;
    }
    if (changed && onExit) {
      void onExit().catch(() => {});
    }
    if (backNavigation === "replace") {
      router.replace(backHref);
      return;
    }
    router.push(backHref);
  }, [doSave, onExit, backHref, backNavigation, router, document.content]);

  // 导出当前文档为 .md 文件（始终用最新内容，含未保存改动）
  // 注意：组件 prop 名为 document，会遮蔽全局 document，这里必须用 window.document
  function exportMarkdown() {
    const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = window.document.createElement("a");
    link.href = url;
    const base = document.title.trim() || "未命名文档";
    link.download = `${base.replace(/[\\/:*?"<>|]/g, "_")}.md`;
    window.document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  // 三栏拖拽排序（pointer 事件，丝滑无卡顿）
  function startPanelDrag(e: ReactPointerEvent, key: PanelKey) {
    e.preventDefault();
    let lastX = e.clientX;
    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - lastX;
      if (Math.abs(dx) < 90) return;
      lastX = ev.clientX;
      const idx = panelOrderRef.current.indexOf(key);
      const targetIdx = dx > 0 ? idx + 1 : idx - 1;
      if (targetIdx < 0 || targetIdx >= panelOrderRef.current.length) return;
      // 记录交换前位置（FLIP first）
      for (const k of panelOrderRef.current) {
        firstRectsRef.current[k] = panelElRefs.current[k]?.getBoundingClientRect() ?? null;
      }
      const next = [...panelOrderRef.current];
      [next[idx], next[targetIdx]] = [next[targetIdx], next[idx]];
      panelOrderRef.current = next;
      setPanelOrder(next);
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  // 面板重排后 FLIP 过渡：从旧位置平滑滑到新位置
  useLayoutEffect(() => {
    for (const k of panelOrder) {
      const el = panelElRefs.current[k];
      const first = firstRectsRef.current[k];
      if (!el || !first) continue;
      const dx = first.left - el.getBoundingClientRect().left;
      if (Math.abs(dx) < 0.5) continue;
      el.style.transition = "none";
      el.style.transform = `translateX(${dx}px)`;
    }
    const raf1 = requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        for (const k of panelOrder) {
          const el = panelElRefs.current[k];
          if (!el) continue;
          el.style.transition = "transform 300ms ease-out";
          el.style.transform = "";
        }
      });
    });
    return () => cancelAnimationFrame(raf1);
  }, [panelOrder]);

  const startRename = useCallback(() => {
    if (readOnly || !onRename) return;
    setRenameValue(document.title);
    setRenaming(true);
  }, [document.title, onRename, readOnly]);

  const commitRename = useCallback(async () => {
    const next = renameValue.trim();
    if (!next || next === document.title) {
      setRenaming(false);
      return;
    }
    try {
      await onRename?.(next);
      setRenaming(false);
    } catch {
      // 重命名失败保持编辑状态，由父层提示
    }
  }, [renameValue, document.title, onRename]);

  // 挂载工作室时通知 body 隐藏外部顶栏与悬浮伙伴，杜绝双层透传和遮挡
  useEffect(() => {
    window.document.body.classList.add("studio-active");
    return () => {
      window.document.body.classList.remove("studio-active");
    };
  }, []);

  // Ctrl/Cmd+S 立即保存
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void doSave();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [doSave]);

  return (
    <div
      className="studio-root studio-theme-campus relative flex h-full flex-col"
    >
      {/* 面板遮罩层（z-1）：统一保证文字可读 */}
      <div className="studio-surface-mask" aria-hidden />
      {/* 顶栏独立保护（z-2）：14 高度的毛玻璃，避免顶栏文字和背景打架 */}
      <div className="studio-header-mask" aria-hidden />

      {/* 顶栏：返回 + 标题 + 工具控制 + 保存状态（移动端高触控面积、标题留足宽度） */}
      <header
        className="relative z-30 flex min-h-14 shrink-0 items-center gap-2 border-b border-foreground/10 px-2.5 py-1.5 text-foreground sm:gap-3 sm:px-4"
      >
        <button
          type="button"
          onClick={() => void handleBack()}
          aria-label={backLabel}
          className="group inline-flex min-h-10 shrink-0 items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90 sm:px-3.5"
        >
          <CaretLeft className="size-4 transition-transform group-hover:-translate-x-0.5" weight="bold" />
          <span className="hidden sm:inline">{backLabel}</span>
          <span className="sm:hidden">返回</span>
        </button>
        <div className="hidden h-4 w-px shrink-0 bg-foreground/12 sm:block" />
        <div className="min-w-0 flex-1">
          {renaming ? (
            <input
              autoFocus
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void commitRename();
                if (e.key === "Escape") setRenaming(false);
              }}
              onBlur={() => void commitRename()}
              className="w-full max-w-md border-b-2 border-primary bg-transparent pb-0.5 text-sm font-semibold leading-tight text-foreground outline-none"
            />
          ) : (
            <button
              type="button"
              onClick={startRename}
              disabled={!onRename}
              className="group flex min-h-10 max-w-full items-center gap-1.5 text-left text-foreground"
            >
              <span className="truncate text-sm font-semibold leading-tight text-foreground">
                {document.title}
              </span>
              {onRename && (
                <PencilSimple className="size-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
              )}
            </button>
          )}
        </div>
        {/* 桌面端：顶栏中央工具组 */}
        <div className="hidden shrink-0 items-center gap-2 xl:flex">
          <PaletteSwitch />
          <div className="flex items-center gap-0.5 rounded-full border border-border/60 bg-foreground/[0.04] p-0.5">
            <button
              type="button"
              onClick={() => setOutlineOpen((v) => !v)}
              className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium transition-all duration-200 ${
                outlineOpen ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-foreground/[0.08] hover:text-foreground"
              }`}
            >
              <List className="size-3.5" />
              目录
            </button>
            {aiEnabled && (
              <button
                type="button"
                onClick={() => setAiOpen((v) => !v)}
                className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium transition-all duration-200 ${
                  aiOpen ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-foreground/[0.08] hover:text-foreground"
                }`}
              >
                <ChatCircleText className="size-3.5" />
                整理
              </button>
            )}
            {!readOnly && (
              <button
                type="button"
                onClick={() => setMode(mode === "split" ? "focus" : "split")}
                className={`flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium transition-all duration-200 ${
                  mode === "focus" ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-foreground/[0.08] hover:text-foreground"
                }`}
              >
                <Eye className="size-3.5" />
                {mode === "focus" ? "编辑模式" : "专注阅读"}
              </button>
            )}
          </div>
        </div>

        {/* 中小屏：收纳非高频工具到设置菜单，保持顶栏清爽 */}
        <div className="flex shrink-0 items-center gap-1.5 xl:hidden">
          <PaletteSwitch />
          <div className="relative" ref={popoverRef}>
            <button
              type="button"
              aria-label="编辑器设置"
              aria-expanded={popoverOpen}
              onClick={() => setPopoverOpen((v) => !v)}
              className="flex size-10 shrink-0 items-center justify-center rounded-full border border-border bg-foreground/[0.04] text-muted-foreground transition-colors hover:border-foreground/25 hover:text-foreground"
            >
              <Sliders className="size-4" />
            </button>
            {popoverOpen && (
              <div className="absolute right-0 top-12 z-40 w-64 max-w-[calc(100vw-1.5rem)] rounded-2xl border border-border bg-[var(--surface-elevated)] p-3 text-foreground shadow-2xl backdrop-blur-2xl">
                <p className="mb-2 px-1 text-xs font-semibold text-muted-foreground">工作台工具</p>
                <div className="flex flex-col gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setOutlineOpen((value) => !value);
                      setPopoverOpen(false);
                    }}
                    className="hidden min-h-10 items-center justify-between rounded-xl border border-border/70 px-3 py-2 text-xs font-medium text-foreground hover:bg-foreground/[0.05] lg:flex"
                  >
                    <span className="flex items-center gap-2"><List className="size-4 text-primary" />目录面板</span>
                    <span className="text-muted-foreground">{outlineOpen ? "已显示" : "已隐藏"}</span>
                  </button>
                  {aiEnabled && (
                    <button
                      type="button"
                      onClick={() => {
                        setAiOpen((value) => !value);
                        setPopoverOpen(false);
                      }}
                      className="hidden min-h-10 items-center justify-between rounded-xl border border-border/70 px-3 py-2 text-xs font-medium text-foreground hover:bg-foreground/[0.05] lg:flex"
                    >
                      <span className="flex items-center gap-2"><ChatCircleText className="size-4 text-primary" />整理助手</span>
                      <span className="text-muted-foreground">{aiOpen ? "已显示" : "已隐藏"}</span>
                    </button>
                  )}
                  {!readOnly && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setMode(mode === "split" ? "focus" : "split");
                          setPopoverOpen(false);
                        }}
                        className="flex min-h-10 items-center gap-2 rounded-xl border border-border/70 px-3 py-2 text-xs font-medium text-foreground hover:bg-foreground/[0.05]"
                      >
                        <Eye className="size-4 text-primary" />
                        切换到{mode === "focus" ? "编辑模式" : "专注阅读"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          exportMarkdown();
                          setPopoverOpen(false);
                        }}
                        className="flex min-h-10 items-center gap-2 rounded-xl border border-border/70 px-3 py-2 text-xs font-medium text-foreground hover:bg-foreground/[0.05]"
                      >
                        <DownloadSimple className="size-4 text-primary" />
                        导出 Markdown 文件
                      </button>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {!readOnly && (
          <button
            type="button"
            onClick={exportMarkdown}
            className="hidden h-9 shrink-0 items-center gap-1.5 rounded-full border border-border bg-foreground/[0.04] px-3 text-xs font-medium text-muted-foreground transition-colors hover:border-foreground/25 hover:text-foreground sm:flex"
          >
            <DownloadSimple className="size-3.5" />
            导出
          </button>
        )}
        {!readOnly && <SaveIndicator state={saveState} />}
      </header>

      {/* 移动端 Tab 切换（桌面端隐藏，保证 44px 触控高度） */}
      <div className="relative z-20 flex shrink-0 border-b border-foreground/10 lg:hidden">
        {(
          aiEnabled
            ? [
                { key: "outline", label: "目录" },
                { key: "doc", label: "文档" },
                { key: "ai", label: "整理" },
              ]
            : [
                { key: "outline", label: "目录" },
                { key: "doc", label: "文档" },
              ]
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setMobileTab(tab.key as "outline" | "doc" | "ai")}
            className={`flex min-h-11 flex-1 items-center justify-center text-xs font-medium transition-colors ${
              mobileTab === tab.key
                ? "border-b-2 border-primary bg-primary/10 font-semibold text-primary"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 三栏主体（可拖拽排序；移动端按 Tab 切换显示） */}
      <div className="flex min-h-0 flex-1">
        {panelOrder.map((key) => {
          if (key === "outline") {
            return (
              <div
                key={key}
                ref={(el) => {
                  panelElRefs.current["outline"] = el;
                }}
                className={`relative shrink-0 overflow-hidden transition-[width,transform] duration-300 ease-out ${
                  outlineOpen ? "lg:w-56 lg:translate-x-0" : "lg:w-0 lg:-translate-x-6"
                } ${mobileTab === "outline" ? "flex w-full" : "hidden"} lg:flex relative z-10`}
              >
                <PanelGrip onPointerDown={(e) => startPanelDrag(e, "outline")} />
                <div className="flex h-full w-full lg:w-56">
                  <OutlinePanel headings={headings} onNavigate={handleNavigate} />
                </div>
              </div>
            );
          }
          if (key === "editor") {
            return (
              <div
                key={key}
                role="region"
                aria-label="文档阅读与编辑区"
                ref={(el) => {
                  panelElRefs.current["editor"] = el;
                }}
                className={`relative min-w-0 flex-1 overflow-hidden lg:block ${
                  mobileTab === "doc" ? "block" : "hidden"
                } relative z-10`}
              >
                <PanelGrip onPointerDown={(e) => startPanelDrag(e, "editor")} />
                <EditorPane
                  ref={editorRef}
                  value={content}
                  mode={mode}
                  onChange={handleChange}
                  onSelectionAction={handleSelectionAction}
                  readOnly={readOnly}
                  selectionActionEnabled={aiEnabled}
                />
              </div>
            );
          }
          return (
            <div
              key={key}
              ref={(el) => {
                panelElRefs.current["ai"] = el;
              }}
              data-studio-panel="ai"
              className={`relative shrink-0 overflow-hidden ${mobileTab === "ai" ? "flex w-full" : "hidden"} lg:flex relative z-10`}
              style={{
                width: aiOpen ? (aiExpanded ? AI_PANEL_EXPANDED_WIDTH : AI_PANEL_WIDTH) : 0,
                transform: aiOpen ? "translateX(0)" : "translateX(16px)",
                transition: "width 300ms ease-out, transform 300ms ease-out",
              }}
            >
              <PanelGrip onPointerDown={(e) => startPanelDrag(e, "ai")} />
              <div className="flex h-full w-full">
                <AiChatPanel
                  document={content}
                  context={ai?.context}
                  onStreamEnd={() => void handleAiStreamEnd()}
                  quote={selectedQuote}
                  onClearQuote={() => setSelectedQuote(null)}
                  storageKey={ai?.context?.refId ? `${ai.context.kind}:${ai.context.refId}` : undefined}
                  aiExpanded={aiExpanded}
                  onToggleAiExpanded={() => setAiExpanded((value) => !value)}
                  autoFocus={autoFocusAi}
                  starterPrompt={autoFocusAi ? "为我制定一个 7 天学习计划，目标是：" : undefined}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function PanelGrip({ onPointerDown }: { onPointerDown: (e: ReactPointerEvent) => void }) {
  return (
    <div
      onPointerDown={onPointerDown}
      className="absolute left-1/2 top-1 z-20 flex h-6 -translate-x-1/2 cursor-grab items-center justify-center rounded-md border border-foreground/15 bg-background/90 px-1.5 text-muted-foreground shadow-lg backdrop-blur transition-colors hover:text-foreground active:cursor-grabbing"
    >
      <DotsSixVertical className="size-4" />
    </div>
  );
}

function SaveIndicator({ state }: { state: SaveState }) {
  if (state === "saving") {
    return (
      <span className="flex shrink-0 items-center gap-1.5 text-[11px] text-muted-foreground">
        <Spinner className="size-3.5 animate-spin" />
        保存中…
      </span>
    );
  }
  if (state === "dirty") {
    return (
      <span className="flex shrink-0 items-center gap-1.5 text-[11px] text-amber-300/90">
        <span className="size-1.5 rounded-full bg-amber-300/90" />
        未保存
      </span>
    );
  }
  if (state === "error") {
    return (
      <span className="flex shrink-0 items-center gap-1.5 text-[11px] text-amber-400">
        <WarningCircle className="size-3.5" weight="fill" />
        保存失败
      </span>
    );
  }
  return (
    <span className="flex shrink-0 items-center gap-1.5 text-[11px] text-muted-foreground">
      <CheckCircle className="size-3.5 text-muted-foreground" weight="fill" />
      已保存
    </span>
  );
}

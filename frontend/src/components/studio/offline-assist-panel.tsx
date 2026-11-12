"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ClipboardText, Copy, Eraser, FileArrowDown, Sparkle } from "@phosphor-icons/react";

export const DOUBAO_PLAN_TEMPLATE = `请帮我把下面的学习目标整理成一份可执行的个人学习计划。

请严格按照下面的 Markdown 格式输出，不要添加格式之外的解释：

# 计划名称

## 目标
写清楚最终要达到的结果，尽量具体、可检查。

## 计划说明
写清楚学习周期、每天大致投入时间和整体节奏。

## 学习指导
按阶段说明每个阶段学什么、怎么学、完成标准是什么。

## 任务安排
- [ ] 任务一：写成具体、可执行、可以打勾的任务
- [ ] 任务二：写清楚完成标准

要求：
- 任务平铺列出，不要按周或按天嵌套；
- 每个任务只做一件事，标题简洁明确；
- 一般输出 5 到 20 个任务；
- 只输出 Markdown，不要使用代码块包裹；
- 不要虚构我没有提供的课程、教材或考试日期。

我的学习目标或原始计划：
（把你的目标、课程、考试时间、每天可学习时长粘贴在这里）`;

function stripCodeFence(value: string): string {
  return value
    .replace(/^\uFEFF/, "")
    .trim()
    .replace(/^```(?:markdown|md)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

function normalizeTaskLine(line: string): string | null {
  const match = /^\s*(?:[-*+]|\d+[.)])\s+(?:\[([ xX])\]\s*)?(.+?)\s*$/.exec(line);
  if (!match) return null;
  const checked = match[1]?.toLowerCase() === "x" ? "x" : " ";
  return `- [${checked}] ${match[2].trim()}`;
}

/** 将豆包输出整理成本站可识别的 Markdown；不联网、不调用模型。 */
export function formatDoubaoPlan(raw: string, currentDocument: string): string {
  const cleaned = stripCodeFence(raw);
  if (!cleaned) return currentDocument.trim();

  const lines = cleaned.split(/\r?\n/);
  const taskHeading = lines.findIndex((line) => /^#{1,6}\s*(任务安排|任务清单)\s*$/.test(line.trim()));

  if (taskHeading >= 0) {
    let inTasks = false;
    return lines
      .map((line) => {
        if (/^#{1,6}\s*(任务安排|任务清单)\s*$/.test(line.trim())) {
          inTasks = true;
          return "## 任务安排";
        }
        if (inTasks && /^#{1,6}\s+/.test(line.trim())) inTasks = false;
        if (inTasks) return normalizeTaskLine(line) ?? line;
        return line;
      })
      .join("\n")
      .trim();
  }

  const taskLines = lines.map(normalizeTaskLine).filter((line): line is string => Boolean(line));
  if (taskLines.length > 0) {
    const base = currentDocument.trim();
    return `${base ? `${base}\n\n` : ""}## 任务安排\n${taskLines.join("\n")}`.trim();
  }

  const base = currentDocument.trim();
  return `${base ? `${base}\n\n` : ""}## 豆包整理结果\n${cleaned}`.trim();
}

interface OfflineAssistPanelProps {
  document: string;
  onApply: (content: string) => void;
  autoFocus?: boolean;
}

export function OfflineAssistPanel({ document, onApply, autoFocus = false }: OfflineAssistPanelProps) {
  const [pasted, setPasted] = useState("");
  const [copied, setCopied] = useState(false);
  const [message, setMessage] = useState("");
  const pasteRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (autoFocus) pasteRef.current?.focus();
  }, [autoFocus]);

  async function copyTemplate() {
    try {
      await navigator.clipboard.writeText(DOUBAO_PLAN_TEMPLATE);
      setCopied(true);
      setMessage("模板已复制，打开豆包粘贴后使用。");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setMessage("复制失败，请手动选中模板复制。");
    }
  }

  function applyResult() {
    if (!pasted.trim()) {
      setMessage("先把豆包输出粘贴到下面的输入框。");
      pasteRef.current?.focus();
      return;
    }
    onApply(formatDoubaoPlan(pasted, document));
    setPasted("");
    setMessage("已整理并放入文档，保存后任务清单会自动同步。");
  }

  return (
    <aside className="flex min-h-0 min-w-0 flex-1 flex-col border-l border-foreground/[0.08] bg-background/35">
      <div className="flex h-12 shrink-0 items-center gap-2 border-b border-foreground/[0.08] px-4">
        <ClipboardText className="size-4 text-primary" weight="duotone" />
        <span className="text-[13px] font-semibold">离线整理</span>
        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">无需联网</span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <div className="rounded-xl border border-primary/20 bg-primary/[0.07] p-3.5">
          <div className="flex items-start gap-2.5">
            <Sparkle className="mt-0.5 size-4 shrink-0 text-primary" weight="duotone" />
            <div>
              <p className="text-xs font-semibold text-foreground">豆包负责生成，本站负责整理</p>
              <p className="mt-1.5 text-[11px] leading-5 text-muted-foreground">
                先复制模板到豆包，让豆包按格式输出；再把结果粘贴回来，本站只在本地整理并保存。
              </p>
            </div>
          </div>
        </div>

        <section className="mt-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-foreground">1 · 复制豆包模板</p>
              <p className="mt-1 text-[10px] text-muted-foreground">模板会要求豆包输出可直接同步的任务清单。</p>
            </div>
            <button
              type="button"
              onClick={() => void copyTemplate()}
              className="flex shrink-0 items-center gap-1.5 rounded-lg bg-primary px-2.5 py-1.5 text-[11px] font-semibold text-primary-foreground transition hover:bg-primary/90"
            >
              {copied ? <Check className="size-3.5" weight="bold" /> : <Copy className="size-3.5" />}
              {copied ? "已复制" : "复制模板"}
            </button>
          </div>
          <pre className="mt-2 max-h-52 overflow-auto whitespace-pre-wrap rounded-lg border border-foreground/[0.08] bg-foreground/[0.035] p-3 text-[10px] leading-4 text-muted-foreground">
            {DOUBAO_PLAN_TEMPLATE}
          </pre>
        </section>

        <section className="mt-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-foreground">2 · 粘贴豆包结果</p>
              <p className="mt-1 text-[10px] text-muted-foreground">支持完整 Markdown，也支持普通编号任务。</p>
            </div>
            <button
              type="button"
              onClick={() => { setPasted(""); setMessage(""); }}
              disabled={!pasted}
              className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-[11px] text-muted-foreground transition hover:bg-foreground/[0.06] hover:text-foreground disabled:opacity-30"
            >
              <Eraser className="size-3.5" />清空
            </button>
          </div>
          <textarea
            ref={pasteRef}
            value={pasted}
            onChange={(event) => { setPasted(event.target.value); setMessage(""); }}
            placeholder="把豆包生成的内容粘贴到这里…"
            className="mt-2 min-h-40 w-full resize-y rounded-lg border border-foreground/[0.1] bg-background/45 px-3 py-2.5 text-xs leading-5 text-foreground outline-none placeholder:text-muted-foreground/55 focus:border-primary/45 focus:ring-2 focus:ring-primary/10"
          />
          <button
            type="button"
            onClick={applyResult}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90"
          >
            <FileArrowDown className="size-4" weight="bold" />
            整理并放入文档
          </button>
        </section>

        {message && <p className="mt-3 rounded-lg border border-primary/15 bg-primary/[0.06] px-3 py-2 text-[11px] leading-5 text-primary">{message}</p>}
      </div>
    </aside>
  );
}

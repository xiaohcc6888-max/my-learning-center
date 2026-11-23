"use client";

import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { MarkdownRenderer } from "@/components/ai/markdown-renderer";
import type { ChatMessage } from "@/types";

export function MessageBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === "user";

  return (
    <div className={cn("flex", isUser ? "justify-end" : "justify-start")}>
      <div
        data-bubble={isUser ? "user" : "ai"}
        className={cn(
          "max-w-[80%] rounded-2xl border px-4 py-2.5 text-sm leading-relaxed",
          "backdrop-blur-xl",
          isUser
            ? "rounded-br-md border-primary/40 bg-primary text-primary-foreground shadow-[0_2px_12px_color-mix(in_oklab,var(--color-primary)_25%,transparent)]"
            : "rounded-bl-md border-border bg-[var(--surface-elevated)]/90 text-foreground"
        )}
      >
        {/* 使用 Markdown 渲染器替代纯文本 */}
        {isUser ? (
          <p className="whitespace-pre-wrap">{message.content}</p>
        ) : message.content ? (
          <MarkdownRenderer content={message.content} />
        ) : (
          <span className="flex items-center gap-1.5 opacity-80">
            <span className="inline-block size-1.5 animate-pulse rounded-full bg-current" />
            思考中…
          </span>
        )}
        <p className={cn("mt-1.5 text-[11px] opacity-65 tabular-nums")}>
          {format(message.createdAt, "HH:mm")}
        </p>
      </div>
    </div>
  );
}

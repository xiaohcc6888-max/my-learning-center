"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Eye,
  File,
  Info,
  Spinner,
  Trash,
} from "@phosphor-icons/react";
import { toast } from "sonner";

interface DocInfo {
  sourceName: string;
  sourceType: string;
  chunkCount: number;
  totalChars: number;
  createdAt: string;
}

const typeLabel: Record<string, string> = {
  text: "文本",
  txt: "文本",
  markdown: "文档",
  md: "文档",
  pdf: "PDF",
  docx: "Word",
};

function canViewDoc(sourceType: string, sourceName: string) {
  const normalized = sourceType.toLowerCase();
  if (["markdown", "md"].includes(normalized)) return true;
  return /\.(md|markdown)$/i.test(sourceName);
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} 字节`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.max(0, Math.floor(diff / 60000));
  if (mins < 1) return "刚刚";
  if (mins < 60) return `${mins} 分钟前`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} 小时前`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} 天前`;
  return `${Math.floor(days / 30)} 个月前`;
}

export function KnowledgeBase() {
  const router = useRouter();
  const [docs, setDocs] = useState<DocInfo[]>([]);
  const [loading, setLoading] = useState(true);

  const loadDocs = useCallback((signal?: AbortSignal) => {
    return fetch("/api/knowledge/documents", { signal })
      .then(async (res) => {
        if (!res.ok) throw new Error("load failed");
        const data = await res.json();
        if (!signal?.aborted) setDocs(data.documents ?? []);
      })
      .catch(() => {
        if (!signal?.aborted) toast.error("知识库加载失败，请刷新重试");
      })
      .finally(() => {
        if (!signal?.aborted) setLoading(false);
      });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadDocs(controller.signal);
    return () => controller.abort();
  }, [loadDocs]);

  const deleteDoc = useCallback(
    async (sourceName: string) => {
      try {
        const res = await fetch(
          `/api/knowledge/documents/${encodeURIComponent(sourceName)}`,
          { method: "DELETE" },
        );
        if (res.ok) {
          toast.success(`已删除「${sourceName}」`);
          await loadDocs();
        } else {
          toast.error("删除失败");
        }
      } catch {
        toast.error("删除失败，请稍后重试");
      }
    },
    [loadDocs],
  );

  const viewDoc = useCallback(
    (doc: DocInfo) => {
      if (!canViewDoc(doc.sourceType, doc.sourceName)) {
        toast.error("当前仅支持只读预览 Markdown 文档");
        return;
      }
      router.push(`/docs/knowledge/${encodeURIComponent(doc.sourceName)}`);
    },
    [router],
  );

  return (
    <div className="flex h-full flex-col text-foreground">
      {/* 诚实说明：向量知识库写入暂未启用，不展示必然报错 503 的上传入口 */}
      <div className="border-b border-border/70 p-4">
        <div className="rounded-xl border border-dashed border-border bg-foreground/[0.03] p-4">
          <div className="flex items-start gap-2.5">
            <Info className="mt-0.5 size-4 shrink-0 text-primary" weight="duotone" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-foreground">向量知识库上传暂未开放</p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                当前环境尚未配置向量检索模型，新增文件与文本索引功能处于开发中；下方已索引文档仍可正常查阅或删除。
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 已有知识文档列表（保留真实可用的读取与删除能力） */}
      <div className="thin-scrollbar min-h-0 flex-1 overflow-y-auto">
        <div className="flex items-center justify-between px-4 pb-2 pt-4">
          <p className="text-xs font-semibold text-muted-foreground">已有知识文档</p>
          <span className="text-xs tabular-nums text-muted-foreground">{docs.length} 份</span>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Spinner className="size-5 animate-spin text-primary" />
          </div>
        ) : docs.length === 0 ? (
          <p className="px-4 py-10 text-center text-xs leading-6 text-muted-foreground">
            当前没有已保存的知识库文档。
            <br />
            你可以在「阅读与文档」页面整理日常笔记。
          </p>
        ) : (
          <div className="space-y-2 px-3 pb-4">
            {docs.map((doc) => (
              <div
                key={doc.sourceName}
                className="group flex items-start gap-3 rounded-xl border border-border/70 bg-foreground/[0.03] p-3 transition hover:border-primary/35"
              >
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <File className="size-4" weight="duotone" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-foreground">
                    {doc.sourceName}
                  </p>
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                    <span>{typeLabel[doc.sourceType] ?? doc.sourceType}</span>
                    <span>{formatBytes(doc.totalChars)}</span>
                    <span>{timeAgo(doc.createdAt)}</span>
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {canViewDoc(doc.sourceType, doc.sourceName) && (
                    <button
                      type="button"
                      onClick={() => viewDoc(doc)}
                      aria-label={`查看文档：${doc.sourceName}`}
                      title="只读预览"
                      className="flex size-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-primary/10 hover:text-primary"
                    >
                      <Eye className="size-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void deleteDoc(doc.sourceName)}
                    aria-label={`删除文档：${doc.sourceName}`}
                    title="删除文档"
                    className="flex size-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-rose-500/12 hover:text-[var(--status-danger)]"
                  >
                    <Trash className="size-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

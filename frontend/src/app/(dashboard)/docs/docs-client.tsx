"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowUpRight,
  FilePlus,
  FileText,
  MagnifyingGlass,
  Plus,
  Trash,
  UploadSimple,
  X,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface DocListItem {
  id: string;
  title: string;
  updatedAt: string;
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  const diff = Date.now() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "刚刚";
  if (minutes < 60) return `${minutes} 分钟前`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} 小时前`;
  return new Intl.DateTimeFormat("zh-CN", {
    month: "short",
    day: "numeric",
  }).format(date);
}

export function DocsClient({ documents }: { documents: DocListItem[] }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [docs, setDocs] = useState(documents);
  const [query, setQuery] = useState("");
  const [creating, setCreating] = useState(false);
  const [importing, setImporting] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DocListItem | null>(null);
  const dragDepth = useRef(0);

  const filteredDocs = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return docs;
    return docs.filter((doc) => doc.title.toLowerCase().includes(trimmed));
  }, [docs, query]);

  async function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (!file) return;
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (["md", "markdown", "txt", "docx", "pdf"].includes(ext)) {
      await importFile(file);
    } else if (ext === "doc") {
      toast.error("暂不支持旧版 .doc 格式，请在 Word/WPS 中另存为 .docx 后再导入");
    } else {
      toast.error(`不支持 .${ext} 格式，支持 .docx、.pdf、.md、.markdown、.txt`);
    }
  }

  async function createDocument() {
    setCreating(true);
    try {
      const res = await fetch("/api/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "未命名文档", content: "# 未命名文档\n" }),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      router.push(`/docs/${data.document.id}`);
    } catch {
      toast.error("创建失败，请稍后重试");
    } finally {
      setCreating(false);
    }
  }

  async function importFile(file: File) {
    if (importing) return;
    setImporting(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const res = await fetch("/api/documents", {
        method: "POST",
        body: form,
      });
      const data = (await res.json().catch(() => null)) as {
        document?: { id?: string };
        meta?: { sourceType?: string; charCount?: number; pageCount?: number | null };
        message?: string;
        error?: string;
      } | null;
      if (!res.ok || !data?.document?.id) {
        throw new Error(data?.message || data?.error || "导入失败，请确认文件格式有效且未加密");
      }
      const chars = data.meta?.charCount;
      toast.success(chars ? `文档已解析导入（${chars} 字）` : "文档已导入");
      router.push(`/docs/${data.document.id}`);
    } catch (err) {
      const msg = err instanceof Error && err.message ? err.message : "导入失败，请确认文件格式有效";
      toast.error(msg);
    } finally {
      setImporting(false);
    }
  }

  async function removeDocument(id: string) {
    try {
      const res = await fetch(`/api/documents/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      setDocs((prev) => prev.filter((d) => d.id !== id));
      toast.success("文档已删除");
      setDeleteTarget(null);
    } catch {
      toast.error("删除失败，请稍后重试");
    }
  }

  return (
    <div
      className="relative"
      onDragEnter={(e) => {
        e.preventDefault();
        dragDepth.current++;
        setDragging(true);
      }}
      onDragOver={(e) => {
        e.preventDefault();
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        dragDepth.current--;
        if (dragDepth.current <= 0) setDragging(false);
      }}
      onDrop={handleDrop}
    >
      {/* 操作栏：新建 + 导入 + 标题检索 + 计数 */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={createDocument}
            disabled={creating}
            className="flex h-10 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90 disabled:opacity-50 sm:text-[13px]"
          >
            <Plus className="size-4" weight="bold" />
            {creating ? "创建中…" : "新建文档"}
          </button>
          <button
            type="button"
            disabled={importing}
            onClick={() => fileRef.current?.click()}
            className="flex h-10 items-center gap-1.5 rounded-xl border border-border bg-[var(--surface-panel-bg)] px-3.5 text-xs font-medium text-foreground shadow-xs backdrop-blur-xl transition hover:border-primary/40 hover:bg-foreground/[0.06] disabled:opacity-50 sm:text-[13px]"
          >
            <UploadSimple className="size-4 text-primary" />
            {importing ? "解析导入中…" : "导入 Word / PDF / MD"}
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".md,.markdown,.txt,.docx,.pdf"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void importFile(file);
              e.target.value = "";
            }}
          />
        </div>

        <div className="flex flex-1 items-center gap-2.5 sm:justify-end">
          {docs.length > 0 && (
            <div className="relative flex-1 sm:max-w-xs">
              <MagnifyingGlass className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                role="searchbox"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索文档标题…"
                aria-label="搜索文档标题"
                className="h-10 w-full rounded-xl border border-border bg-[var(--surface-panel-bg)] pl-9 pr-8 text-sm text-foreground outline-none backdrop-blur-xl placeholder:text-muted-foreground focus:border-primary/60 sm:text-[13px]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="清除搜索"
                  className="absolute right-2 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
          )}
          <span className="shrink-0 rounded-full border border-border/70 bg-[var(--surface-panel-bg)] px-3 py-1.5 text-xs font-medium tabular-nums text-foreground backdrop-blur-xl">
            共 {docs.length} 篇
          </span>
        </div>
      </div>

      {/* 支持格式说明与向量索引状态提示 */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 bg-[var(--surface-panel-bg)] px-4 py-2.5 text-xs text-muted-foreground backdrop-blur-xl">
        <span>支持拖入或上传 `.docx`（Word）、`.pdf`（PDF）、`.md`、`.markdown`、`.txt`，自动提取为可编辑与 AI 分析的文档。</span>
        <span className="rounded-full border border-border bg-foreground/[0.04] px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground">
          向量知识库索引 · 开发中
        </span>
      </div>

      {/* 文档列表 / 空状态 */}
      {docs.length === 0 ? (
        <div className="product-panel mt-4 flex min-h-68 flex-col items-center justify-center border-dashed px-6 py-10 text-center">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-primary/12 text-primary">
            <FileText className="size-6" weight="duotone" />
          </span>
          <h2 className="mt-4 text-base font-semibold text-foreground">还没有学习文档</h2>
          <p className="mt-1.5 max-w-sm text-sm leading-6 text-muted-foreground">
            新建一篇课堂笔记，或将本地的 Word (.docx)、PDF (.pdf) 或 Markdown 文件拖到这里直接解析并配合 AI 分析。
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={createDocument}
              disabled={creating}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-50"
            >
              <Plus className="size-4" weight="bold" />
              新建第一篇文档
            </button>
            <button
              type="button"
              disabled={importing}
              onClick={() => fileRef.current?.click()}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-border bg-foreground/[0.04] px-4 text-xs font-medium text-foreground transition hover:bg-foreground/[0.08] disabled:opacity-50"
            >
              <UploadSimple className="size-4 text-primary" />
              {importing ? "解析导入中…" : "导入 Word / PDF / 本地文件"}
            </button>
          </div>
        </div>
      ) : filteredDocs.length === 0 ? (
        <div className="product-panel flex min-h-44 flex-col items-center justify-center px-6 py-10 text-center">
          <p className="text-sm font-medium text-foreground">没有找到标题包含“{query}”的文档</p>
          <button
            type="button"
            onClick={() => setQuery("")}
            className="mt-3 text-xs font-medium text-primary underline-offset-4 hover:underline"
          >
            查看全部 {docs.length} 篇文档
          </button>
        </div>
      ) : (
        <section
          className="product-panel overflow-hidden"
          aria-label="文档列表"
        >
          <div className="hidden grid-cols-[minmax(0,1fr)_10rem_8rem] border-b border-border/70 px-5 py-3 text-xs font-semibold text-muted-foreground md:grid">
            <span>文档名称</span>
            <span>最后更新</span>
            <span className="text-right">操作</span>
          </div>
          {filteredDocs.map((doc) => (
            <article
              key={doc.id}
              onClick={() => router.push(`/docs/${doc.id}`)}
              className="group grid min-h-20 cursor-pointer grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border/50 px-4 py-3.5 transition-colors last:border-b-0 hover:bg-foreground/[0.04] sm:px-5 md:grid-cols-[minmax(0,1fr)_10rem_8rem]"
            >
              <div className="flex min-w-0 items-center gap-3.5">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary transition group-hover:border-primary/40">
                  <FilePlus className="size-5" weight="duotone" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-foreground">{doc.title}</p>
                  <p className="mt-1 text-xs text-muted-foreground md:hidden">{formatTime(doc.updatedAt)}</p>
                </div>
              </div>
              <p className="hidden text-xs font-medium text-muted-foreground md:block">{formatTime(doc.updatedAt)}</p>
              <div className="flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  aria-label={`删除文档：${doc.title}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setDeleteTarget(doc);
                  }}
                  className="flex size-11 items-center justify-center rounded-xl text-muted-foreground transition hover:bg-rose-500/12 hover:text-[var(--status-danger)] sm:size-9"
                >
                  <Trash className="size-4" />
                </button>
                <span
                  aria-hidden="true"
                  className="flex size-9 items-center justify-center rounded-xl text-muted-foreground transition group-hover:bg-primary/10 group-hover:text-primary"
                >
                  <ArrowUpRight className="size-4" weight="bold" />
                </span>
              </div>
            </article>
          ))}
        </section>
      )}

      {/* 拖拽导入遮罩 */}
      {dragging && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm">
          <div className="rounded-2xl border-2 border-dashed border-primary/70 bg-[var(--surface-elevated)] px-10 py-8 text-center text-foreground shadow-2xl">
            <UploadSimple className="mx-auto mb-3 size-8 text-primary" />
            <p className="text-sm font-semibold text-foreground">松开即可导入文档</p>
            <p className="mt-1 text-xs text-muted-foreground">支持 .docx（Word）、.pdf（PDF）、.md、.markdown、.txt（最大 10MB）</p>
          </div>
        </div>
      )}

      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className="border border-border bg-[var(--surface-elevated)] text-foreground backdrop-blur-2xl">
          <DialogHeader>
            <DialogTitle>删除这篇文档？</DialogTitle>
            <DialogDescription>“{deleteTarget?.title}”删除后无法恢复。</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>取消</Button>
            <Button
              variant="destructive"
              onClick={() => deleteTarget && void removeDocument(deleteTarget.id)}
            >
              确认删除
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

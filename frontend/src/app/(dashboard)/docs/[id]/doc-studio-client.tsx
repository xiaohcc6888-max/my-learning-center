"use client";

import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";
import { MarkdownStudio } from "@/components/studio/markdown-studio";

interface DocStudioClientProps {
  docId: string;
  title: string;
  initialContent: string;
  initialUpdatedAt?: string;
  readOnly?: boolean;
  backHref?: string;
  backLabel?: string;
  backNavigation?: "push" | "replace";
}

export function DocStudioClient({
  docId,
  title: initialTitle,
  initialContent,
  initialUpdatedAt = "",
  readOnly = false,
  backHref = "/docs",
  backLabel = "返回文档列表",
  backNavigation = "push",
}: DocStudioClientProps) {
  const [title, setTitle] = useState(initialTitle);
  const baseUpdatedAtRef = useRef(initialUpdatedAt);

  const handleSave = useCallback(
    async (content: string) => {
      const res = await fetch(`/api/documents/${docId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, baseUpdatedAt: baseUpdatedAtRef.current }),
      });
      const data = (await res.json().catch(() => null)) as {
        document?: { updatedAt?: string };
        error?: string;
      } | null;
      if (res.status === 409) {
        const message = data?.error ?? "文档已在其他窗口更新，请刷新后再保存";
        toast.error(message);
        throw new Error(message);
      }
      if (!res.ok) throw new Error(data?.error ?? "保存失败");
      if (data?.document?.updatedAt) baseUpdatedAtRef.current = data.document.updatedAt;
    },
    [docId]
  );

  const handleRename = useCallback(
    async (nextTitle: string) => {
      const res = await fetch(`/api/documents/${docId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: nextTitle, baseUpdatedAt: baseUpdatedAtRef.current }),
      });
      const data = (await res.json().catch(() => null)) as {
        document?: { updatedAt?: string };
        error?: string;
      } | null;
      if (res.status === 409) {
        const message = data?.error ?? "文档已在其他窗口更新，请刷新后再重命名";
        toast.error(message);
        throw new Error(message);
      }
      if (!res.ok) throw new Error(data?.error ?? "重命名失败");
      if (data?.document?.updatedAt) baseUpdatedAtRef.current = data.document.updatedAt;
      setTitle(nextTitle);
      toast.success("已重命名");
    },
    [docId]
  );

  return (
    // 全屏覆盖（z-50 盖住 TopNav），上下 100% 占满
    <div className="fixed inset-0 z-50">
      <MarkdownStudio
        document={{ id: docId, title, content: initialContent }}
        onSave={handleSave}
        onRename={readOnly ? undefined : handleRename}
        backHref={backHref}
        backLabel={backLabel}
        backNavigation={backNavigation}
        ai={readOnly ? undefined : {
          context: { kind: "doc", refId: docId },
        }}
        readOnly={readOnly}
        // 进入文档工作台直接是专注阅读模式；想对照编辑时点顶栏"专注阅读"切换
        defaultMode="focus"
      />
    </div>
  );
}

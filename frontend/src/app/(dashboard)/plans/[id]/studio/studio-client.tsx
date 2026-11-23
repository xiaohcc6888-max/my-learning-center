"use client";

import { useCallback, useRef, useState } from "react";
import { toast } from "sonner";
import { MarkdownStudio } from "@/components/studio/markdown-studio";

interface StudioClientProps {
  planId: string;
  title: string;
  initialContent: string;
  initialUpdatedAt?: string;
  /** 新建计划跳转（?focusAi=1）：进入后自动聚焦离线整理输入框 */
  autoFocusAi?: boolean;
}

export function StudioClient({
  planId,
  title: initialTitle,
  initialContent,
  initialUpdatedAt = "",
  autoFocusAi = false,
}: StudioClientProps) {
  const [title, setTitle] = useState(initialTitle);
  const baseUpdatedAtRef = useRef(initialUpdatedAt);
  const handleRename = useCallback(async (name: string) => {
    const response = await fetch(`/api/plans/${planId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, baseUpdatedAt: baseUpdatedAtRef.current }),
    });
    const data = (await response.json().catch(() => null)) as {
      updatedAt?: string;
      error?: string;
    } | null;
    if (response.status === 409) {
      const message = data?.error ?? "计划已在其他窗口更新，请刷新后再重命名";
      toast.error(message);
      throw new Error(message);
    }
    if (!response.ok) throw new Error(data?.error ?? "重命名失败");
    if (data?.updatedAt) baseUpdatedAtRef.current = data.updatedAt;
    setTitle(name);
    toast.success("已重命名");
  }, [planId]);
  const handleSave = useCallback(
    async (content: string) => {
      const res = await fetch(`/api/plans/${planId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ document: content, baseUpdatedAt: baseUpdatedAtRef.current }),
      });
      const data = (await res.json().catch(() => null)) as {
        updatedAt?: string;
        error?: string;
      } | null;
      if (res.status === 409) {
        const message = data?.error ?? "计划已在其他窗口更新，请刷新后再保存";
        toast.error(message);
        throw new Error(message);
      }
      if (!res.ok) throw new Error(data?.error ?? "保存失败");
      if (data?.updatedAt) baseUpdatedAtRef.current = data.updatedAt;
    },
    [planId]
  );

  return (
    // 全屏覆盖（z-50 盖住 TopNav），上下 100% 占满
    <div className="fixed inset-0 z-50">
      <MarkdownStudio
        document={{ id: planId, title, content: initialContent }}
        onSave={handleSave}
        onRename={handleRename}
        backHref="/plans"
        backLabel="返回计划列表"
        autoFocusAi={autoFocusAi}
        ai={{
          context: { kind: "plan", refId: planId },
        }}
        // 进入工作台直接是专注阅读模式；想对照编辑时点顶栏"专注阅读"切换
        defaultMode="focus"
      />
    </div>
  );
}

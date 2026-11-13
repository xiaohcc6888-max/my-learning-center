"use client";

import { useCallback, useState } from "react";
import { toast } from "sonner";
import { MarkdownStudio } from "@/components/studio/markdown-studio";

interface StudioClientProps {
  planId: string;
  title: string;
  initialContent: string;
  /** 新建计划跳转（?focusAi=1）：进入后自动聚焦离线整理输入框 */
  autoFocusAi?: boolean;
}

export function StudioClient({
  planId,
  title: initialTitle,
  initialContent,
  autoFocusAi = false,
}: StudioClientProps) {
  const [title, setTitle] = useState(initialTitle);
  const handleRename = useCallback(async (name: string) => {
    const response = await fetch(`/api/plans/${planId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name }),
    });
    if (!response.ok) throw new Error("重命名失败");
    setTitle(name);
    toast.success("已重命名");
  }, [planId]);
  const handleSave = useCallback(
    async (content: string) => {
      const res = await fetch(`/api/plans/${planId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ document: content }),
      });
      if (!res.ok) throw new Error("保存失败");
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

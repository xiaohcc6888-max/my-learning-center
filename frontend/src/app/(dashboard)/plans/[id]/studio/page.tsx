import { requireAuth } from "@/lib/auth-utils";
import { backendFetch } from "@/lib/backend";
import type { Plan, PlanTask } from "@/types/models";
import { notFound } from "next/navigation";
import { StudioClient } from "./studio-client";
import {
  ensureTaskSectionInDocument,
  planWithTasksToMarkdown,
} from "@/lib/studio/plan-serialize";

export const dynamic = "force-dynamic";

export default async function PlanStudioPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ focusAi?: string }>;
}) {
  const user = await requireAuth();
  const { id } = await params;
  const { focusAi } = await searchParams;

  const plan = await backendFetch<Plan>(`/plans/${encodeURIComponent(id)}`);
  const { tasks } = await backendFetch<{ tasks: PlanTask[] }>(`/plans/${encodeURIComponent(id)}/tasks`);

  // 优先使用已保存的文档；没有文档时用结构化字段 + 任务生成详细文档（含学习指导）
  const hasDocument = !!plan.document && plan.document.trim().length > 0;
  const content = ensureTaskSectionInDocument(
    hasDocument
      ? (plan.document as string)
      : planWithTasksToMarkdown(
          {
            name: plan.name,
            description: plan.description,
            goal: plan.goal,
          },
          tasks
        ),
    tasks
  );

  return (
    <StudioClient
      planId={plan.id}
      title={plan.name}
      initialContent={content}
      initialUpdatedAt={plan.updatedAt.toISOString()}
      autoFocusAi={focusAi === "1"}
    />
  );
}

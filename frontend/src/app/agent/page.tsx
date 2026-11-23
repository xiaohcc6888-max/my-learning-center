import { requireAuth } from "@/lib/auth-utils";
import { RainforestExplorer } from "@/components/agent/rainforest-explorer";
import { LearningBackdrop } from "@/components/campus/learning-backdrop";

// AI 学习助手独立页面：负责对话、复盘和计划生成。
export default async function AgentPage({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  await requireAuth();
  const { new: isNew } = await searchParams;
  return (
    <div className="scenic-shell relative flex min-h-[100dvh] flex-col">
      <LearningBackdrop />
      <div className="relative z-10 flex flex-1">
        <RainforestExplorer initialPlanner={isNew === "1"} />
      </div>
    </div>
  );
}

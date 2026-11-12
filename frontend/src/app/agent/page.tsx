import { requireAuth } from "@/lib/auth-utils";
import { RainforestExplorer } from "@/components/agent/rainforest-explorer";

// AI 学习助手独立页面：负责对话、复盘和计划生成。
export default async function AgentPage({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  await requireAuth();
  const { new: isNew } = await searchParams;
  return <RainforestExplorer initialPlanner={isNew === "1"} />;
}

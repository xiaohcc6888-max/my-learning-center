import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth-utils";
import { prisma } from "@/lib/prisma";

const blankDocument = (name: string, goal?: string) => [
  `# ${name}`,
  "",
  "## 目标",
  goal || "（填写这个计划最终要达成的结果）",
  "",
  "## 计划说明",
  "（整体安排、时间节奏）",
  "",
  "## 学习指导",
  "（分阶段展开：每个阶段学什么、怎么学、完成标准）",
  "",
  "## 任务安排",
  "（把豆包按模板生成的任务粘贴到离线整理面板）",
].join("\n");

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const plans = await prisma.plan.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: { tasks: { select: { status: true } } },
  });
  return NextResponse.json({
    plans: plans.map((plan) => {
      const totalTasks = plan.tasks.length;
      const completedTasks = plan.tasks.filter((task) => task.status === "done").length;
      return {
        id: plan.id,
        name: plan.name,
        description: plan.description,
        goal: plan.goal,
        status: plan.status,
        totalTasks,
        completedTasks,
        pendingTasks: totalTasks - completedTasks,
        progress: totalTasks ? Math.round((completedTasks / totalTasks) * 100) : 0,
      };
    }),
  });
}

export async function POST(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = await request.json().catch(() => ({})) as { name?: string; goal?: string };
  const name = body.name?.trim().slice(0, 120) || "未命名计划";
  const goal = body.goal?.trim().slice(0, 500) || null;
  const plan = await prisma.plan.create({ data: { userId: user.id, name, goal, document: blankDocument(name, goal || undefined) } });
  return NextResponse.json({ plan }, { status: 201 });
}

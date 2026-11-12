import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth-utils";
import { prisma } from "@/lib/prisma";
import { planTaskSourceHash } from "@/lib/plan-tasks";
import { syncTasksFromDocument } from "@/lib/studio/plan-sync";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const plan = await prisma.plan.findUnique({ where: { id } });
  if (!plan || plan.userId !== user.id) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const tasks = await prisma.planTask.findMany({
    where: { planId: id },
    // id 兜底排序：拆分出来的任务 weekNumber/dayNumber 多为 null，不加 id 排序不稳定会乱序
    orderBy: [{ weekNumber: "asc" }, { dayNumber: "asc" }, { id: "asc" }],
  });

  // 任务是否过期：文档（含目标/说明）自上次同步后是否有改动。
  const stale =
    !!plan.tasksSourceHash && plan.tasksSourceHash !== planTaskSourceHash(plan);

  return NextResponse.json({
    stale,
    tasks: tasks.map((t) => ({ ...t, completedAt: t.completedAt?.toISOString() ?? null, createdAt: t.createdAt.toISOString() })),
  });
}

/** 仅根据当前文档中的勾选任务同步，不调用在线模型。 */
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const plan = await prisma.plan.findUnique({ where: { id } });
  if (!plan || plan.userId !== user.id) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const sync = await syncTasksFromDocument(id, user.id, plan.document ?? "");
  await prisma.plan.update({
    where: { id },
    data: { tasksSourceHash: planTaskSourceHash(plan) },
  });
  return NextResponse.json(sync);
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const { taskId, status, title, dayNumber } = await req.json();

  const task = await prisma.planTask.findUnique({ where: { id: taskId } });
  if (!task || task.planId !== id) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const plan = await prisma.plan.findUnique({ where: { id } });
  if (!plan || plan.userId !== user.id) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const data: Record<string, unknown> = {};
  if (title !== undefined) data.title = title;
  if (dayNumber !== undefined) data.dayNumber = dayNumber;
  if (status !== undefined) { data.status = status; data.completedAt = status === "done" ? new Date() : null; }

  const updated = await prisma.planTask.update({ where: { id: taskId }, data });
  return NextResponse.json({ ...updated, completedAt: updated.completedAt?.toISOString() ?? null, createdAt: updated.createdAt.toISOString() });
}

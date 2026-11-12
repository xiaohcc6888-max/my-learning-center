import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth-utils";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const [courses, plans, doneTasks, documents] = await Promise.all([
    prisma.courseSchedule.count({ where: { userId: user.id } }),
    prisma.plan.count({ where: { userId: user.id } }),
    prisma.planTask.count({ where: { userId: user.id, status: "done" } }),
    prisma.document.count({ where: { userId: user.id } }),
  ]);
  return NextResponse.json({ stats: { courses, plans, doneTasks, documents } });
}

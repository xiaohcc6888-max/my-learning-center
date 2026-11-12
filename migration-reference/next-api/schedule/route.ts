import { NextRequest, NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth-utils";
import { prisma } from "@/lib/prisma";

function clean(value: unknown, max = 120) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export async function GET() {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const courses = await prisma.courseSchedule.findMany({
    where: { userId: user.id },
    orderBy: [{ weekday: "asc" }, { startTime: "asc" }, { period: "asc" }],
  });
  return NextResponse.json({ courses });
}

export async function POST(request: NextRequest) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const weekday = Number(body?.weekday);
  const courseName = clean(body?.courseName, 80);
  const period = clean(body?.period, 40);
  const startTime = clean(body?.startTime, 5);
  const endTime = clean(body?.endTime, 5);
  if (!Number.isInteger(weekday) || weekday < 1 || weekday > 7 || !courseName || !period || !/^\d{2}:\d{2}$/.test(startTime) || !/^\d{2}:\d{2}$/.test(endTime)) {
    return NextResponse.json({ error: "请填写星期、课程名称、节次和完整时间" }, { status: 400 });
  }

  const course = await prisma.courseSchedule.create({
    data: {
      userId: user.id,
      weekday,
      courseName,
      period,
      startTime,
      endTime,
      classroom: clean(body?.classroom, 80) || null,
      teacher: clean(body?.teacher, 40) || null,
    },
  });
  return NextResponse.json({ course }, { status: 201 });
}

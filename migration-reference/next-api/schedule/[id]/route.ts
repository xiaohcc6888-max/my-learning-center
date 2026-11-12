import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth-utils";
import { prisma } from "@/lib/prisma";

export async function DELETE(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await context.params;
  const result = await prisma.courseSchedule.deleteMany({ where: { id, userId: user.id } });
  if (!result.count) return NextResponse.json({ error: "课程不存在" }, { status: 404 });
  return NextResponse.json({ ok: true });
}

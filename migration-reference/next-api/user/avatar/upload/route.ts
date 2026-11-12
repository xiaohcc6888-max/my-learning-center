import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth-utils";
import { prisma } from "@/lib/prisma";
import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";

const MAX_AVATAR_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
};

const AVATAR_DIR = path.join(process.cwd(), ".data", "avatars");

/** 未配置 OSS 时，浏览器直接把文件 POST 到这里，落盘到 .data/avatars */
export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "缺少文件" }, { status: 400 });
  }
  if (file.size > MAX_AVATAR_SIZE) {
    return NextResponse.json({ error: "图片不能超过 5MB" }, { status: 400 });
  }
  const ext = ALLOWED_TYPES[file.type];
  if (!ext) {
    return NextResponse.json({ error: "只支持 PNG / JPG / WebP / GIF" }, { status: 400 });
  }

  const dir = path.join(AVATAR_DIR, user.id);
  await fs.mkdir(dir, { recursive: true });
  try {
    const old = await fs.readdir(dir);
    await Promise.all(old.map((f) => fs.unlink(path.join(dir, f)).catch(() => {})));
  } catch {
    /* ignore */
  }

  const name = `${crypto.randomBytes(8).toString("hex")}.${ext}`;
  await fs.writeFile(path.join(dir, name), Buffer.from(await file.arrayBuffer()));

  const publicUrl = `/api/user/avatar/file/${user.id}/${name}`;
  await prisma.user.update({ where: { id: user.id }, data: { image: publicUrl } });
  return NextResponse.json({ ok: true, publicUrl });
}

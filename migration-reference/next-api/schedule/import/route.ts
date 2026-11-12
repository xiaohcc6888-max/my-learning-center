import { NextRequest, NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth-utils";
import { periodLabel, SCHEDULE_PERIODS } from "@/lib/course-schedule";

type ParsedCourse = {
  weekday: number;
  courseName: string;
  period: string;
  startTime: string;
  endTime: string;
  classroom: string | null;
  teacher: string | null;
};

const weekdayMap: Record<string, number> = {
  一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 日: 7,
};

function parseTime(value: string) {
  const match = value.match(/(\d{1,2})\s*[:：]\s*(\d{2})/);
  if (!match) return null;
  return `${match[1].padStart(2, "0")}:${match[2]}`;
}

function parsePeriodRange(value: string): [number, number] | null {
  const text = value.replace(/\s+/g, " ").trim();
  const match = text.match(/^(?:第\s*)?(\d{1,2})(?:\s*[-—至]\s*(\d{1,2})?)?\s*节?$/);
  if (!match) return null;
  const start = Number(match[1]);
  const end = match[2] ? Number(match[2]) : /[-—至]/.test(text) ? start + 1 : start;
  const range: [number, number] = [start, end];
  return range[0] >= 1 && range[1] <= SCHEDULE_PERIODS.length && range[1] >= range[0] ? range : null;
}

function periodRangeFromText(line: string): [number, number] | null {
  const withUnit = line.match(/第?\s*(\d{1,2})(?:\s*[-—至]\s*(\d{1,2}))?\s*节/);
  if (withUnit) return parsePeriodRange(withUnit[0]);
  return parsePeriodRange(line);
}

function extractDetail(text: string, label: string) {
  // 先去掉 OCR 常见的标签断裂空格：场 地 / 教 学班组成
  const normalized = text
    .replace(/场\s+地/g, "场地")
    .replace(/教\s+学班组成/g, "教学班组成")
    .replace(/教\s+师/g, "教师")
    .replace(/课\s+程地点/g, "课程地点")
    .replace(/课\s+地点/g, "课地点")
    .replace(/校\s+区/g, "校区");
  const pattern = new RegExp(`${label}\\s*[:：]\\s*([^;；|｜/]+?)(?=\\s*(?:/|｜|\\s+(?:周数|校区|课程地点|课地点|场地|教师|教学班组成|班级)\\s*[:：])|$)`);
  return normalized.match(pattern)?.[1]?.trim() || null;
}

function cleanCourseName(value: string) {
  let name = value
    .replace(/[★☆○〇●()（）【】\[\]]/g, "")
    .replace(/(?:周数|校区|课程地点|课地点|场地|教师|教学班组成|学班组成|班级)\s*[:：].*$/g, "")
    .trim();

  // 开头连续的班级代码：科242 / 数科241;数科242
  for (let i = 0; i < 6; i++) {
    const next = name.replace(/^(?:数科|护理|历史|预防医学|科)\d{3}[;；,，]?\s*/g, "");
    if (next === name) break;
    name = next;
  }
  name = name
    .replace(/^[-—至\s:：;；]+|[-—至\s:：;；]+$/g, "")
    .trim();

  // 清洗后若含详情残片，视为无效
  if (/校区|教师|场地|教学班|学班|号楼|周数/.test(name)) {
    return "";
  }
  if (name.length < 2) {
    name = value.replace(/[^\u4e00-\u9fa5A-Za-z]/g, "").slice(0, 20);
    if (/校区|教师|场地|教学班|学班|号楼|周数/.test(name)) return "";
  }
  return name;
}

function isJunkCourseName(name: string) {
  if (!name || name.length < 2 || name.length > 30) return true;
  if (/^(实验|实践|论|验|践)/.test(name) && name.length <= 6) return true;
  if (/^[:：]/.test(name)) return true;
  if (/^[\d:\-\s节周,]+$/.test(name)) return true;
  if (/输出PDF|表格|列表|个人课表查询|节次|第\d学期|\+?添加|我的课程安排|空白课表/.test(name)) return true;
  if (/校区|教师|场地|教学班|学班|号楼|周数/.test(name)) return true;
  if (!/[一-龥]/.test(name)) return true;
  return false;
}

function isCourseDetailLine(line: string) {
  return /(?:周数|校区|课程地点|课地点|场地|教师|教学班组成|班级)\s*[:：]/.test(line);
}

/** 表格课表单元格里常见：课程名 + (1-3节)/周次/校区/教师 混在一行 */
function looksLikeCourseDetailBlob(line: string) {
  return (
    /(?:校区|场地|教师|教学班组成|课程地点|课地点)\s*[:：]/.test(line) &&
    /\d+\s*-\s*\d+\s*周|\d+\s*周/.test(line)
  );
}

function periodRangeFromTimes(times: string[]) {
  if (times.length < 2) return null;
  const start = SCHEDULE_PERIODS.findIndex((slot) => slot.startTime === times[0]);
  const end = SCHEDULE_PERIODS.findIndex((slot) => slot.endTime === times[times.length - 1]);
  if (start < 0 || end < start) return null;
  return [start + 1, end + 1] as [number, number];
}

export function parseText(text: string): ParsedCourse[] {
  const result: ParsedCourse[] = [];
  let currentWeekday: number | null = null;
  let currentPeriod: [number, number] | null = null;
  let periodReady = false;
  let queued: { weekday: number; courseName: string; lines: string[]; times?: string[] } | null = null;
  let pending: { weekday: number; range: [number, number]; courseName: string; lines: string[]; times?: string[] } | null = null;
  const lines = text.split(/\r?\n/).map((line) => line.replace(/\s+/g, " ").trim()).filter(Boolean);

  const flush = () => {
    if (!pending) return;
    if (isJunkCourseName(pending.courseName)) {
      pending = null;
      return;
    }
    // 详情里的 (10-12节) 可覆盖更宽的节次
    let slots: [number, number] = pending.range;
    for (const line of pending.lines) {
      const m = line.match(/[（(]\s*(\d{1,2})\s*-\s*(\d{1,2})\s*节\s*[）)]/);
      if (m) {
        const s = Number(m[1]);
        const e = Number(m[2]);
        if (s >= 1 && e <= SCHEDULE_PERIODS.length && e >= s) {
          slots = [s, e];
          break;
        }
      }
    }
    const startTime = pending.times?.[0] ?? SCHEDULE_PERIODS[slots[0] - 1].startTime;
    const endTime = pending.times?.[pending.times.length - 1] ?? SCHEDULE_PERIODS[slots[1] - 1].endTime;
    const details = pending.lines.join(" ");
    result.push({
      weekday: pending.weekday,
      courseName: pending.courseName,
      period: periodLabel(slots),
      startTime,
      endTime,
      classroom: extractDetail(details, "(?:课程地点|课地点|场地)"),
      teacher: extractDetail(details, "教师"),
    });
    pending = null;
  };

  const startQueued = (range: [number, number]) => {
    if (!queued) return false;
    pending = { weekday: queued.weekday, range, courseName: queued.courseName, lines: queued.lines, times: queued.times };
    queued = null;
    periodReady = false;
    return true;
  };

  for (const rawLine of lines) {
    const line = rawLine.replace(/[|｜]/g, " ");
    const dayMatch = line.match(/(?:周|星期)([一二三四五六日天])/);
    if (dayMatch) {
      const nextWeekday = weekdayMap[dayMatch[1] === "天" ? "日" : dayMatch[1]];
      if (currentWeekday !== nextWeekday) {
        flush();
        queued = null;
        currentPeriod = null;
        periodReady = false;
      }
      currentWeekday = nextWeekday;
    }
    const timeTokens = [...line.matchAll(/\d{1,2}\s*[:：]\s*\d{2}/g)];
    const timeMatches = timeTokens.map((m) => parseTime(m[0])).filter(Boolean) as string[];
    if (!currentWeekday) continue;
    const inlinePeriod = periodRangeFromText(line);
    const firstTimeIndex = timeTokens[0]?.index ?? -1;
    const lastTimeToken = timeTokens[timeTokens.length - 1];
    const afterTimeIndex = lastTimeToken?.index === undefined ? -1 : lastTimeToken.index + lastTimeToken[0].length;
    const beforeTimes = firstTimeIndex >= 0
      ? line.slice(0, firstTimeIndex)
      : "";
    const afterTimes = timeMatches.length
      ? line.slice(afterTimeIndex).trim()
      : line.replace(/(?:周|星期)[一二三四五六日天]/g, "");
    const inlineName = cleanCourseName(timeMatches.length ? afterTimes || beforeTimes : beforeTimes || afterTimes);
    const activeInlinePeriod = inlinePeriod ?? periodRangeFromTimes(timeMatches);

    if (activeInlinePeriod && inlineName) {
      queued = null;
      flush();
      pending = { weekday: currentWeekday, range: activeInlinePeriod, courseName: inlineName, lines: [line], times: timeMatches.length ? timeMatches : undefined };
      flush();
      currentPeriod = activeInlinePeriod;
      periodReady = false;
      continue;
    }

    if (inlinePeriod && !inlineName) {
      flush();
      if (startQueued(inlinePeriod)) {
        currentPeriod = inlinePeriod;
        continue;
      }
      currentPeriod = inlinePeriod;
      periodReady = true;
      continue;
    }

    if (isCourseDetailLine(line) || looksLikeCourseDetailBlob(line)) {
      if (pending) pending.lines.push(line);
      else if (queued) queued.lines.push(line);
      continue;
    }

    // 列表式课表中，地点或图标后的单字可能会被 PDF 提取成独立行，不应误判为课程名。
    if ((pending || queued) && line.length <= 2) {
      (pending ?? queued)?.lines.push(line);
      continue;
    }

    const courseName = cleanCourseName(line);
    if (!courseName || isJunkCourseName(courseName)) continue;
    if (!currentPeriod || !periodReady) {
      if (pending) flush();
      queued = { weekday: currentWeekday, courseName, lines: [line], times: timeMatches.length ? timeMatches : undefined };
      continue;
    }
    flush();
    pending = { weekday: currentWeekday, range: currentPeriod, courseName, lines: [line], times: timeMatches.length ? timeMatches : undefined };
    periodReady = false;
  }
  if (queued && currentPeriod) startQueued(currentPeriod);
  flush();
  return result;
}

export async function POST(request: NextRequest) {
  const user = await getAuthUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const formData = await request.formData();
  const uploaded = [...formData.getAll("files"), ...formData.getAll("file")];
  const files = uploaded.filter((value): value is File => value instanceof File);
  if (!files.length) {
    return NextResponse.json({ error: "请选择 PDF、JPG、JPEG 或 PNG 课表文件" }, { status: 400 });
  }
  if (files.length > 12) {
    return NextResponse.json({ error: "一次最多识别 12 个课表文件，请分批导入" }, { status: 400 });
  }

  const { execFile } = await import("child_process");
  const { writeFile, unlink, readFile } = await import("fs/promises");
  const { randomUUID } = await import("crypto");
  const path = await import("path");
  const os = await import("os");
  const allCourses: ParsedCourse[] = [];
  const extractedParts: string[] = [];
  const errors: string[] = [];
  const fileNames: string[] = [];

  for (const file of files) {
    const extension = file.name.toLowerCase().match(/\.(pdf|jpg|jpeg|png)$/)?.[1];
    if (!extension) {
      errors.push(`${file.name}：格式不支持`);
      continue;
    }
    const token = randomUUID();
    const inputPath = path.join(os.tmpdir(), `schedule-${token}.${extension}`);
    const txtPath = path.join(os.tmpdir(), `schedule-${token}.txt`);
    try {
      await writeFile(inputPath, Buffer.from(await file.arrayBuffer()));
      const scriptName = extension === "pdf" ? "extract_pdf.py" : "ocr_schedule.py";
      const scriptPath = path.join(process.cwd(), "scripts", scriptName);
      await new Promise<void>((resolve, reject) => {
        execFile("python", [scriptPath, inputPath, txtPath], { timeout: 90000 }, (error, stdout, stderr) => {
          if (error) reject(new Error(stderr || stdout || error.message)); else resolve();
        });
      });
      const text = await readFile(txtPath, "utf-8");
      const courses = parseText(text);
      fileNames.push(file.name);
      allCourses.push(...courses);
      extractedParts.push(`【${file.name}】\n${text.slice(0, 12000)}`);
      if (!courses.length) errors.push(`${file.name}：没有识别出课程`);
    } catch (error) {
      errors.push(`${file.name}：${error instanceof Error ? error.message : "无法识别文字"}`);
    } finally {
      await unlink(inputPath).catch(() => {});
      await unlink(txtPath).catch(() => {});
    }
  }

  if (!allCourses.length) {
    return NextResponse.json({ error: errors.join("；") || "没有识别出课程" }, { status: 400 });
  }
  const filtered = allCourses.filter((c) => !isJunkCourseName(c.courseName));
  if (!filtered.length) {
    return NextResponse.json({ error: errors.join("；") || "没有识别出有效课程" }, { status: 400 });
  }
  return NextResponse.json({ fileNames, fileType: "multiple", courses: filtered, extractedText: extractedParts.join("\n\n"), warnings: errors });
}

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  CalendarBlank,
  Clock,
  FilePdf,
  ImageSquare,
  ListDashes,
  MapPin,
  PencilSimple,
  Plus,
  SquaresFour,
  Trash,
  UploadSimple,
  User,
  X,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { getPeriodRange, isValidCourseName, SCHEDULE_PERIODS } from "@/lib/course-schedule";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type Course = {
  id: string;
  weekday: number;
  courseName: string;
  period: string;
  startTime: string;
  endTime: string;
  classroom: string | null;
  teacher: string | null;
};

type DraftCourse = Omit<Course, "id">;
const weekdays = ["周一", "周二", "周三", "周四", "周五", "周六", "周日"];
const emptyDraft: DraftCourse = {
  weekday: 1,
  courseName: "",
  period: "第1-2节",
  startTime: "08:05",
  endTime: "09:35",
  classroom: "",
  teacher: "",
};
const ROW_HEIGHT = 86;

// Cron / Notion Calendar 风格：高对比实体浅色卡片 + 鲜明左侧学科强调条，杜绝底层按钮透传
const courseCardThemes = [
  {
    card: "bg-[#fff1f2] border-[#fda4af]/80 border-l-[#e11d48] text-[#1e293b]",
    badge: "bg-[#ffe4e6] text-[#9f1239]",
    dot: "bg-[#f43f5e]",
  },
  {
    card: "bg-[#f0f9ff] border-[#7dd3fc]/80 border-l-[#0284c7] text-[#1e293b]",
    badge: "bg-[#e0f2fe] text-[#075985]",
    dot: "bg-[#0ea5e9]",
  },
  {
    card: "bg-[#ecfdf5] border-[#6ee7b7]/80 border-l-[#059669] text-[#1e293b]",
    badge: "bg-[#d1fae5] text-[#065f46]",
    dot: "bg-[#10b981]",
  },
  {
    card: "bg-[#fffbeb] border-[#fcd34d]/80 border-l-[#d97706] text-[#1e293b]",
    badge: "bg-[#fef3c7] text-[#92400e]",
    dot: "bg-[#f59e0b]",
  },
  {
    card: "bg-[#f5f3ff] border-[#c4b5fd]/80 border-l-[#7c3aed] text-[#1e293b]",
    badge: "bg-[#ede9fe] text-[#5b21b6]",
    dot: "bg-[#8b5cf6]",
  },
  {
    card: "bg-[#ecfeff] border-[#67e8f9]/80 border-l-[#0891b2] text-[#1e293b]",
    badge: "bg-[#cffafe] text-[#155e75]",
    dot: "bg-[#06b6d4]",
  },
  {
    card: "bg-[#fff7ed] border-[#fdba74]/80 border-l-[#ea580c] text-[#1e293b]",
    badge: "bg-[#ffedd5] text-[#9a3412]",
    dot: "bg-[#f97316]",
  },
];

function getTodayWeekday(): number {
  const now = new Date(Date.now() + 8 * 3600000);
  const day = now.getUTCDay(); // 0=Sun..6=Sat
  return day === 0 ? 7 : day;
}

export function ScheduleClient({ initialCourses }: { initialCourses: Course[] }) {
  const [courses, setCourses] = useState<Course[]>(initialCourses);
  const [draft, setDraft] = useState<DraftCourse>(emptyDraft);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const [showImporter, setShowImporter] = useState(false);
  const [viewMode, setViewMode] = useState<"day" | "week">("week");
  const [todayWeekday, setTodayWeekday] = useState<number>(1);
  const [selectedDay, setSelectedDay] = useState<number>(1);
  const [detailCourse, setDetailCourse] = useState<Course | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Course | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [parsed, setParsed] = useState<DraftCourse[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [lastImportedCount, setLastImportedCount] = useState(0);
  const [importProgress, setImportProgress] = useState<{ completed: number; total: number } | null>(null);

  // 挂载后通过 rAF 同步北京时间今天星期，移动端默认优先展示更易读的「日视图」
  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      const today = getTodayWeekday();
      setTodayWeekday(today);
      setSelectedDay(today);
      if (window.innerWidth < 768) {
        setViewMode("day");
      }
    });
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const grouped = useMemo(
    () =>
      weekdays.map((_, index) => {
        const slots = new Map<string, Course>();
        for (const course of courses.filter((item) => item.weekday === index + 1)) {
          if (!isValidCourseName(course.courseName)) continue;
          const key = `${course.period}|${course.startTime}|${course.endTime}`;
          if (!slots.has(key)) slots.set(key, course);
        }
        return [...slots.values()].sort((a, b) => a.startTime.localeCompare(b.startTime));
      }),
    [courses],
  );

  const totalCourseCount = useMemo(
    () => grouped.reduce((sum, list) => sum + list.length, 0),
    [grouped],
  );
  const todayCourseCount = grouped[todayWeekday - 1]?.length ?? 0;
  const activeDayCourses = grouped[selectedDay - 1] ?? [];

  function openEmptySlot(weekday: number, period?: (typeof SCHEDULE_PERIODS)[number]) {
    setEditingId(null);
    setDraft({
      ...emptyDraft,
      weekday,
      period: period ? period.label : "第1-2节",
      startTime: period ? period.startTime : "08:05",
      endTime: period ? period.endTime : "09:35",
    });
    setShowForm(true);
  }

  function openEditCourse(course: Course) {
    setEditingId(course.id);
    setDraft({
      weekday: course.weekday,
      courseName: course.courseName,
      period: course.period,
      startTime: course.startTime,
      endTime: course.endTime,
      classroom: course.classroom ?? "",
      teacher: course.teacher ?? "",
    });
    setDetailCourse(null);
    setShowForm(true);
    window.requestAnimationFrame(() => {
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  }

  async function saveCourse(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const payload = {
      ...draft,
      classroom: draft.classroom?.trim() ? draft.classroom.trim() : null,
      teacher: draft.teacher?.trim() ? draft.teacher.trim() : null,
    };
    try {
      const response = await fetch(editingId ? `/api/schedule/${editingId}` : "/api/schedule", {
        method: editingId ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) {
        const msg = data.error ?? (editingId ? "修改失败" : "添加失败");
        setMessage(msg);
        toast.error(msg);
      } else {
        setCourses((current) =>
          editingId
            ? current.map((item) => (item.id === editingId ? data.course : item))
            : [...current, data.course],
        );
        setDraft({ ...emptyDraft, weekday: draft.weekday });
        setEditingId(null);
        setShowForm(false);
        toast.success(editingId ? `已更新「${data.course.courseName}」` : `已添加「${data.course.courseName}」`);
      }
    } catch {
      toast.error(editingId ? "网络异常，修改失败" : "网络异常，添加失败");
    } finally {
      setBusy(false);
    }
  }

  async function importScheduleFiles(fileList: FileList | File[]) {
    const files = Array.from(fileList).filter((file) => /\.(pdf|jpg|jpeg|png)$/i.test(file.name));
    if (!files.length) {
      setMessage("请拖入 PDF、JPG、JPEG 或 PNG 课表文件。");
      return;
    }
    if (files.length > 12) {
      setMessage("一次最多导入 12 个文件，请分批拖入。");
      return;
    }
    setLastImportedCount(files.length);
    setImportProgress({ completed: 0, total: files.length });
    setBusy(true);
    setMessage(`已接收 ${files.length} 个文件，正在批量识别…`);
    const warnings: string[] = [];
    try {
      const formData = new FormData();
      for (const file of files) formData.append("files", file, file.name);
      setImportProgress({ completed: 0, total: files.length });
      const response = await fetch("/api/schedule/import", { method: "POST", body: formData });
      const data = await response.json();
      setImportProgress({ completed: files.length, total: files.length });
      const allCourses: DraftCourse[] = Array.isArray(data.courses) ? data.courses : [];
      if (!response.ok) {
        setMessage(data.error ?? "课表识别失败");
        return;
      }
      if (Array.isArray(data.warnings) && data.warnings.length) warnings.push(...data.warnings);
      if (!allCourses.length) {
        setMessage(
          warnings.join("；") ||
            "文件已识别，但没有找到“星期 + 节次 + 课程名”格式。支持表格课表（横表头星期）和列表课表。",
        );
      } else {
        setParsed(allCourses);
        const warning = warnings.length ? `；${warnings.join("；")}` : "";
        setMessage(`已从 ${files.length} 个文件识别出 ${allCourses.length} 门课程，请核对后保存${warning}。`);
      }
    } catch {
      setMessage("课表识别服务暂时不可用，请确认服务正在运行后重试。");
    } finally {
      setImportProgress(null);
      setBusy(false);
    }
  }

  function importScheduleFile(event: React.ChangeEvent<HTMLInputElement>) {
    if (event.target.files?.length) void importScheduleFiles(event.target.files);
    event.target.value = "";
  }

  function getDroppedFiles(dataTransfer: DataTransfer) {
    const files = Array.from(dataTransfer.files);
    if (files.length) return files;
    return Array.from(dataTransfer.items)
      .filter((item) => item.kind === "file")
      .map((item) => item.getAsFile())
      .filter((file): file is File => Boolean(file));
  }

  function handleDrop(event: React.DragEvent<HTMLLabelElement>) {
    event.preventDefault();
    setIsDragging(false);
    if (!busy) {
      const files = getDroppedFiles(event.dataTransfer);
      if (files.length) void importScheduleFiles(files);
      else setMessage("微信这次没有把图片作为文件交给网页。请先在微信中保存图片，或点击此区域后一次选择多张图片。");
    }
  }

  function handlePaste(event: React.ClipboardEvent<HTMLLabelElement>) {
    if (busy) return;
    const files = getDroppedFiles(event.clipboardData);
    if (files.length) {
      event.preventDefault();
      void importScheduleFiles(files);
    }
  }

  async function saveParsed() {
    setBusy(true);
    const saved: Course[] = [];
    const remaining: DraftCourse[] = [];
    const failed: string[] = [];
    const validCourses = parsed.filter((course) => isValidCourseName(course.courseName));
    const skipped = parsed.length - validCourses.length;
    for (const course of validCourses) {
      const response = await fetch("/api/schedule", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(course),
      });
      if (response.ok) saved.push((await response.json()).course);
      else {
        failed.push(course.courseName);
        remaining.push(course);
      }
    }
    setCourses((current) => [...current, ...saved]);
    setParsed(remaining);
    setLastImportedCount(0);
    const summary = `${saved.length ? `已保存 ${saved.length} 门课程。` : "没有保存新课程。"}${skipped ? `已跳过 ${skipped} 条缺少有效课程名的记录，请核对原课表。` : ""}${failed.length ? `以下课程保存失败：${failed.join("、")}。` : ""}`;
    setMessage(summary);
    if (saved.length) toast.success(`已保存 ${saved.length} 门课程`);
    setBusy(false);
  }

  async function confirmRemoveCourse() {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      const response = await fetch(`/api/schedule/${deleteTarget.id}`, { method: "DELETE" });
      if (!response.ok) {
        toast.error("删除课程失败，请重试");
        return;
      }
      const removed = deleteTarget;
      setCourses((current) => current.filter((course) => course.id !== removed.id));
      if (detailCourse?.id === removed.id) setDetailCourse(null);
      setDeleteTarget(null);
      toast.success(`已删除「${removed.courseName}」`);
    } catch {
      toast.error("网络异常，删除失败");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="product-page product-page--redesigned space-y-5">
      {/* 顶部工具栏：标题 + 视图切换 + 导入/添加，放在课表上方方便一眼触达 */}
      <header className="product-panel flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-primary">
            <CalendarBlank className="size-4" weight="duotone" />
            <span className="text-xs font-semibold tracking-wider">个人课程安排</span>
          </div>
          <div className="mt-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-[26px]">
              课程表
            </h1>
            <p className="text-xs text-muted-foreground sm:text-[13px]">
              本周共 <strong className="font-semibold tabular-nums text-foreground">{totalCourseCount}</strong> 门课 · 今日{" "}
              <strong className="font-semibold tabular-nums text-primary">{todayCourseCount}</strong> 门
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* 日视图 / 周视图 切换 */}
          <div
            role="tablist"
            aria-label="课表视图切换"
            className="inline-flex h-11 items-center rounded-xl border border-border bg-foreground/[0.04] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "day"}
              onClick={() => setViewMode("day")}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-all ${
                viewMode === "day"
                  ? "bg-primary text-primary-foreground shadow-sm font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <ListDashes className="size-4" weight={viewMode === "day" ? "bold" : "regular"} />
              日视图
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === "week"}
              onClick={() => setViewMode("week")}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-all ${
                viewMode === "week"
                  ? "bg-primary text-primary-foreground shadow-sm font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <SquaresFour className="size-4" weight={viewMode === "week" ? "bold" : "regular"} />
              周视图
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowImporter((v) => !v)}
            className={`inline-flex h-11 items-center gap-1.5 rounded-xl border px-3.5 text-xs font-medium transition sm:text-[13px] ${
              showImporter
                ? "border-primary/45 bg-primary/12 text-primary"
                : "border-border bg-foreground/[0.04] text-foreground hover:bg-foreground/[0.08]"
            }`}
          >
            <UploadSimple className="size-4" />
            导入课表
          </button>

          <button
            type="button"
            onClick={() => openEmptySlot(selectedDay)}
            className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90 sm:text-[13px]"
          >
            <Plus className="size-4" weight="bold" />
            添加课程
          </button>
        </div>
      </header>

      {/* 折叠式导入区（保留全部拖拽/粘贴/批量 OCR 能力） */}
      {showImporter && (
        <section
          aria-label="课程表文件导入"
          className="product-panel p-4 sm:p-5"
        >
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-foreground">批量导入课表（PDF / 截图识别）</h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                支持拖入、选择或直接粘贴图片，最多 12 个文件（单文件 ≤ 8MB），识别后可先核对再保存。
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowImporter(false)}
              aria-label="收起导入面板"
              className="flex size-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          </div>

          <label
            onDragEnter={(event) => {
              event.preventDefault();
              if (!busy) setIsDragging(true);
            }}
            onDragOver={(event) => {
              event.preventDefault();
              if (!busy) setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDropCapture={handleDrop}
            onPaste={handlePaste}
            aria-label="拖入多张课表图片或点击选择文件"
            className={`group flex min-h-[84px] w-full cursor-pointer items-center gap-3.5 rounded-xl border border-dashed px-4 py-3.5 transition ${
              isDragging
                ? "border-primary bg-primary/15 shadow-[0_0_0_3px_color-mix(in_srgb,var(--primary)_18%,transparent)]"
                : "border-primary/40 bg-primary/[0.06] hover:border-primary/70 hover:bg-primary/[0.1]"
            } ${busy ? "cursor-wait opacity-75" : ""}`}
          >
            <span
              className={`flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary transition ${
                isDragging ? "scale-105" : "group-hover:scale-105"
              }`}
            >
              <span className="flex items-center gap-0.5">
                <FilePdf className="size-4" weight="duotone" />
                <ImageSquare className="size-4" weight="duotone" />
              </span>
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-primary">
                {busy
                  ? `正在识别 ${importProgress ? `${importProgress.completed}/${importProgress.total}` : ""} 个文件…`
                  : isDragging
                    ? "松开即可导入"
                    : "拖入多张课表截图，或点击选择文件"}
              </span>
              <span className="mt-1 block text-xs leading-5 text-muted-foreground">
                支持 PDF / JPG / PNG · 也支持直接 Ctrl+V 粘贴截图
              </span>
            </span>
            <input
              type="file"
              multiple
              accept="application/pdf,.pdf,image/jpeg,.jpg,.jpeg,image/png,.png"
              className="hidden"
              onChange={importScheduleFile}
              disabled={busy}
            />
          </label>
        </section>
      )}

      {message && (
        <div
          role="status"
          className="flex items-start justify-between gap-3 rounded-xl border border-primary/25 bg-primary/10 px-4 py-3 text-sm text-foreground"
        >
          <span>{message}</span>
          <button
            type="button"
            onClick={() => setMessage("")}
            aria-label="关闭提示"
            className="shrink-0 rounded-md p-1 text-muted-foreground hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      {/* 手工添加 / 编辑课程表单（完全语义化配色，兼容所有 6 套浅/深主题） */}
      {showForm && (
        <form
          ref={formRef}
          onSubmit={saveCourse}
          className="product-panel space-y-4 p-4 sm:p-5"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground">{editingId ? "编辑课程信息" : "添加新课程"}</h2>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
              }}
              aria-label="关闭课程表单"
              className="flex size-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <label className="text-xs font-medium text-muted-foreground">
              星期
              <select
                value={draft.weekday}
                onChange={(e) => setDraft({ ...draft, weekday: Number(e.target.value) })}
                className="mt-1.5 h-11 w-full rounded-xl border border-border bg-[var(--surface-elevated)] px-3 text-sm text-foreground outline-none focus:border-primary"
              >
                {weekdays.map((day, index) => (
                  <option key={day} value={index + 1}>
                    {day}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-medium text-muted-foreground">
              课程名称 *
              <input
                autoFocus
                required
                value={draft.courseName}
                onChange={(e) => setDraft({ ...draft, courseName: e.target.value })}
                placeholder="例如：高等数学"
                className="mt-1.5 h-11 w-full rounded-xl border border-border bg-[var(--surface-elevated)] px-3 text-sm text-foreground outline-none placeholder:text-muted-foreground/60 focus:border-primary"
              />
            </label>
            <label className="text-xs font-medium text-muted-foreground">
              节次 *
              <input
                required
                value={draft.period}
                onChange={(e) => setDraft({ ...draft, period: e.target.value })}
                placeholder="例如：第1-2节"
                className="mt-1.5 h-11 w-full rounded-xl border border-border bg-[var(--surface-elevated)] px-3 text-sm text-foreground outline-none placeholder:text-muted-foreground/60 focus:border-primary"
              />
            </label>
            <label className="text-xs font-medium text-muted-foreground">
              教室
              <input
                value={draft.classroom ?? ""}
                onChange={(e) => setDraft({ ...draft, classroom: e.target.value })}
                placeholder="例如：勤园201"
                className="mt-1.5 h-11 w-full rounded-xl border border-border bg-[var(--surface-elevated)] px-3 text-sm text-foreground outline-none placeholder:text-muted-foreground/60 focus:border-primary"
              />
            </label>
            <label className="text-xs font-medium text-muted-foreground">
              开始时间 *
              <input
                required
                type="time"
                value={draft.startTime}
                onChange={(e) => setDraft({ ...draft, startTime: e.target.value })}
                className="mt-1.5 h-11 w-full rounded-xl border border-border bg-[var(--surface-elevated)] px-3 text-sm text-foreground outline-none focus:border-primary"
              />
            </label>
            <label className="text-xs font-medium text-muted-foreground">
              结束时间 *
              <input
                required
                type="time"
                value={draft.endTime}
                onChange={(e) => setDraft({ ...draft, endTime: e.target.value })}
                className="mt-1.5 h-11 w-full rounded-xl border border-border bg-[var(--surface-elevated)] px-3 text-sm text-foreground outline-none focus:border-primary"
              />
            </label>
            <label className="text-xs font-medium text-muted-foreground">
              教师
              <input
                value={draft.teacher ?? ""}
                onChange={(e) => setDraft({ ...draft, teacher: e.target.value })}
                placeholder="可选"
                className="mt-1.5 h-11 w-full rounded-xl border border-border bg-[var(--surface-elevated)] px-3 text-sm text-foreground outline-none placeholder:text-muted-foreground/60 focus:border-primary"
              />
            </label>
            <div className="flex items-end gap-2">
              <button
                type="submit"
                disabled={busy}
                className="h-11 flex-1 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-50"
              >
                {busy ? "保存中…" : editingId ? "保存修改" : "保存课程"}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* OCR 识别核对结果 */}
      {parsed.length > 0 && (
        <section className="product-panel border-primary/30 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-foreground">课表识别结果核对</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                已合并本次导入的 {lastImportedCount || "多个"} 个文件，可直接修改课程名后保存。
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setParsed([]);
                setLastImportedCount(0);
              }}
              aria-label="关闭识别结果"
              className="flex size-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="border-b border-border text-xs text-muted-foreground">
                <tr>
                  <th className="pb-2.5 pr-3">星期</th>
                  <th className="pb-2.5 pr-3">课程名称</th>
                  <th className="pb-2.5 pr-3">节次</th>
                  <th className="pb-2.5 pr-3">时间</th>
                  <th className="pb-2.5 pr-3">教室</th>
                  <th className="pb-2.5">教师</th>
                </tr>
              </thead>
              <tbody>
                {parsed.map((course, index) => (
                  <tr key={`${course.courseName}-${index}`} className="border-t border-border/60">
                    <td className="py-2.5 pr-3 text-foreground">{weekdays[course.weekday - 1]}</td>
                    <td className="py-2.5 pr-3">
                      <input
                        value={course.courseName}
                        onChange={(e) =>
                          setParsed((all) =>
                            all.map((item, i) => (i === index ? { ...item, courseName: e.target.value } : item)),
                          )
                        }
                        className="w-full rounded-md border border-transparent bg-transparent px-1.5 py-1 text-foreground outline-none focus:border-primary/40 focus:bg-foreground/[0.04]"
                      />
                    </td>
                    <td className="py-2.5 pr-3 text-muted-foreground">{course.period || "未识别"}</td>
                    <td className="py-2.5 pr-3 tabular-nums text-muted-foreground">
                      {course.startTime}–{course.endTime}
                    </td>
                    <td className="py-2.5 pr-3 text-muted-foreground">{course.classroom || "—"}</td>
                    <td className="py-2.5 text-muted-foreground">{course.teacher || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={saveParsed}
            className="mt-4 h-11 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:bg-primary/90 disabled:opacity-50"
          >
            确认保存 {parsed.length} 门课程
          </button>
        </section>
      )}

      {/* 视图一：日视图（手机和平板极其清晰易读，无挤压、无横向滚动） */}
      {viewMode === "day" ? (
        <section aria-label="每日课程表" className="product-panel p-4 sm:p-5">
          {/* 星期选择条 */}
          <div className="grid grid-cols-7 gap-1.5 sm:gap-2" role="tablist" aria-label="选择星期">
            {weekdays.map((day, index) => {
              const weekdayNum = index + 1;
              const isSelected = selectedDay === weekdayNum;
              const isToday = todayWeekday === weekdayNum;
              const count = grouped[index].length;
              const theme = courseCardThemes[index];
              return (
                <button
                  key={day}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedDay(weekdayNum)}
                  className={`relative flex min-h-14 flex-col items-center justify-center rounded-xl border px-1 py-2 transition-all ${
                    isSelected
                      ? "border-primary bg-primary text-primary-foreground shadow-sm"
                      : isToday
                        ? "border-primary/45 bg-primary/10 text-foreground"
                        : "border-border/70 bg-foreground/[0.03] text-muted-foreground hover:bg-foreground/[0.06] hover:text-foreground"
                  }`}
                >
                  <span className="text-xs font-semibold sm:text-[13px]">{day.replace("周", "")}</span>
                  <span
                    className={`mt-1 text-[10px] leading-none ${
                      isSelected ? "text-primary-foreground/85" : isToday ? "text-primary font-medium" : "text-muted-foreground"
                    }`}
                  >
                    {isToday ? "今天" : `${count}节`}
                  </span>
                  {count > 0 && !isSelected && (
                    <span className={`mt-1 size-1.5 rounded-full ${theme.dot}`} />
                  )}
                </button>
              );
            })}
          </div>

          <div className="mt-5 flex items-center justify-between border-b border-border/60 pb-3">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-semibold text-foreground">
                {weekdays[selectedDay - 1]}
                {selectedDay === todayWeekday && (
                  <span className="ml-2 rounded-full bg-primary/14 px-2 py-0.5 text-xs font-medium text-primary">
                    今天
                  </span>
                )}
              </h2>
              <span className="text-xs text-muted-foreground">
                {activeDayCourses.length} 门课程
              </span>
            </div>
            <button
              type="button"
              onClick={() => openEmptySlot(selectedDay)}
              className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-primary hover:bg-primary/10"
            >
              <Plus className="size-3.5" weight="bold" />
              添加课程
            </button>
          </div>

          {activeDayCourses.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <CalendarBlank className="size-9 text-primary/60" weight="duotone" />
              <p className="mt-3 text-sm font-medium text-foreground">
                {weekdays[selectedDay - 1]}暂无排课
              </p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                可以把这段空闲安排成自主专注或复习计划
              </p>
              <button
                type="button"
                onClick={() => openEmptySlot(selectedDay)}
                className="mt-4 inline-flex h-10 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90"
              >
                <Plus className="size-3.5" weight="bold" />
                为{weekdays[selectedDay - 1]}添加一门课
              </button>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {activeDayCourses.map((course) => {
                const theme = courseCardThemes[selectedDay - 1];
                return (
                  <article
                    key={course.id}
                    onClick={() => setDetailCourse(course)}
                    className={`group flex cursor-pointer items-stretch gap-3.5 rounded-2xl border border-l-4 p-4 shadow-sm transition-transform hover:-translate-y-0.5 ${theme.card}`}
                  >
                    <div className="flex w-20 shrink-0 flex-col justify-center border-r border-slate-900/10 pr-3 tabular-nums">
                      <span className="text-sm font-bold text-slate-900">{course.startTime}</span>
                      <span className="mt-0.5 text-xs text-slate-600">{course.endTime}</span>
                      <span className={`mt-2 inline-flex w-fit rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${theme.badge}`}>
                        {course.period}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-[15px] font-bold leading-snug text-slate-900">
                        {course.courseName}
                      </h3>
                      <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-700">
                        {course.classroom && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="size-3.5 shrink-0 text-slate-500" weight="duotone" />
                            {course.classroom}
                          </span>
                        )}
                        {course.teacher && (
                          <span className="inline-flex items-center gap-1">
                            <User className="size-3.5 shrink-0 text-slate-500" weight="duotone" />
                            {course.teacher}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1 self-center">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditCourse(course);
                        }}
                        aria-label={`编辑${course.courseName}`}
                        className="flex size-11 items-center justify-center rounded-xl text-slate-500 transition hover:bg-primary/12 hover:text-primary"
                      >
                        <PencilSimple className="size-4" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteTarget(course);
                        }}
                        aria-label={`删除${course.courseName}`}
                        className="flex size-11 items-center justify-center rounded-xl text-slate-500 transition hover:bg-rose-500/12 hover:text-rose-700"
                      >
                        <Trash className="size-4" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      ) : (
        /* 视图二：周视图（左侧时间列 sticky 固定 + 实底 Cron 卡片无透传 + 点击查看详情） */
        <section
          aria-label="每周课程表"
          data-schedule-grid
          className="product-panel p-3 sm:p-4 md:p-5"
        >
          <div className="mb-2.5 flex items-center justify-between text-xs text-muted-foreground md:hidden">
            <span>左右滑动查看完整一周 · 左侧节次已固定</span>
            <button
              type="button"
              onClick={() => setViewMode("day")}
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              切回日视图
            </button>
          </div>
          <div className="overflow-x-auto rounded-xl border border-border">
            <div className="min-w-[960px]">
              {/* 表头 */}
              <div className="grid grid-cols-[84px_repeat(7,minmax(122px,1fr))] border-b border-border bg-[var(--ws-surface)]">
                <div className="sticky left-0 z-30 flex h-13 items-center justify-center border-r border-border bg-[var(--ws-surface)] text-xs font-semibold text-muted-foreground shadow-[2px_0_8px_-4px_rgba(0,0,0,0.18)]">
                  节次
                </div>
                {weekdays.map((day, index) => {
                  const isToday = todayWeekday === index + 1;
                  return (
                    <div
                      key={day}
                      className={`flex h-13 items-center justify-center gap-1.5 border-l border-border/70 text-sm font-semibold ${
                        isToday ? "bg-primary/10 text-primary" : "text-foreground"
                      }`}
                    >
                      <span className={`size-2 rounded-full ${courseCardThemes[index].dot}`} />
                      <span>{day}</span>
                      {isToday && (
                        <span className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-semibold leading-none text-primary-foreground">
                          今
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* 网格主体 */}
              <div className="grid grid-cols-[84px_repeat(7,minmax(122px,1fr))]">
                {/* 左侧固定不透明时间列，横向滚动时彻底隔绝底层课程文字透传 */}
                <div className="sticky left-0 z-30 border-r border-border bg-[var(--ws-surface)] shadow-[2px_0_10px_-4px_rgba(0,0,0,0.18)]">
                  {SCHEDULE_PERIODS.map((period) => (
                    <div
                      key={period.number}
                      style={{ height: ROW_HEIGHT }}
                      className="flex flex-col justify-center border-b border-border/60 px-2 text-center last:border-b-0"
                    >
                      <span className="text-xs font-semibold text-foreground">{period.label}</span>
                      <span className="mt-1 text-[11px] tabular-nums text-muted-foreground">
                        {period.startTime}
                      </span>
                      <span className="text-[11px] tabular-nums text-muted-foreground/85">
                        {period.endTime}
                      </span>
                    </div>
                  ))}
                </div>

                {/* 7 天列 */}
                {grouped.map((dayCourses, dayIndex) => {
                  const isToday = todayWeekday === dayIndex + 1;
                  const theme = courseCardThemes[dayIndex];
                  return (
                    <div
                      key={weekdays[dayIndex]}
                      className={`relative border-l border-border/70 ${isToday ? "bg-primary/[0.035]" : ""}`}
                      style={{ height: ROW_HEIGHT * SCHEDULE_PERIODS.length }}
                    >
                      {SCHEDULE_PERIODS.map((period) => (
                        <button
                          key={period.number}
                          type="button"
                          onClick={() => openEmptySlot(dayIndex + 1, period)}
                          aria-label={`添加${weekdays[dayIndex]}${period.label}`}
                          style={{ height: ROW_HEIGHT }}
                          className="group flex w-full items-center justify-center border-b border-border/50 bg-transparent transition last:border-b-0 hover:bg-primary/[0.08] focus-visible:bg-primary/[0.12]"
                        >
                          <span className="rounded-md border border-dashed border-primary/40 px-2 py-1 text-[11px] font-medium text-primary opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                            + 添加
                          </span>
                        </button>
                      ))}

                      {dayCourses.map((course) => {
                        const range = getPeriodRange(course.period) ?? [1, 1];
                        const top = (range[0] - 1) * ROW_HEIGHT + 4;
                        const height = (range[1] - range[0] + 1) * ROW_HEIGHT - 8;
                        return (
                          <article
                            key={course.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => setDetailCourse(course)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                setDetailCourse(course);
                              }
                            }}
                            style={{ top, height }}
                            className={`group absolute inset-x-1 z-10 flex cursor-pointer flex-col overflow-hidden rounded-xl border border-l-[3.5px] p-2.5 text-left shadow-sm transition hover:z-20 hover:shadow-md ${theme.card}`}
                          >
                            <div className="flex items-start justify-between gap-1">
                              <h3 className="line-clamp-2 text-xs font-bold leading-4 text-slate-900">
                                {course.courseName}
                              </h3>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDeleteTarget(course);
                                }}
                                aria-label={`删除${course.courseName}`}
                                className="flex size-6 shrink-0 items-center justify-center rounded-md text-slate-500 opacity-75 transition hover:bg-rose-500/15 hover:text-rose-700 hover:opacity-100"
                              >
                                <Trash className="size-3.5" />
                              </button>
                            </div>
                            <p className="mt-1 text-[11px] font-semibold tabular-nums text-slate-700">
                              {course.startTime}–{course.endTime}
                            </p>
                            {course.classroom && (
                              <p className="mt-0.5 truncate text-[11px] font-medium text-slate-600">
                                {course.classroom}
                              </p>
                            )}
                            {course.teacher && height > 120 && (
                              <p className="mt-0.5 truncate text-[11px] text-slate-500">
                                {course.teacher}
                              </p>
                            )}
                          </article>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 课程详情弹窗（点击任意课程卡片查看完整信息） */}
      <Dialog open={Boolean(detailCourse)} onOpenChange={(open) => !open && setDetailCourse(null)}>
        <DialogContent className="border border-border bg-[var(--surface-elevated)] text-foreground backdrop-blur-2xl sm:max-w-md">
          {detailCourse && (
            <>
              <DialogHeader>
                <div className="flex items-center gap-2">
                  <span
                    className={`size-2.5 rounded-full ${courseCardThemes[(detailCourse.weekday - 1) % 7].dot}`}
                  />
                  <span className="text-xs font-medium text-muted-foreground">
                    {weekdays[detailCourse.weekday - 1]} · {detailCourse.period}
                  </span>
                </div>
                <DialogTitle className="mt-1 text-lg font-semibold leading-snug text-foreground">
                  {detailCourse.courseName}
                </DialogTitle>
                <DialogDescription className="sr-only">课程详细信息</DialogDescription>
              </DialogHeader>
              <div className="space-y-3 py-2 text-sm">
                <div className="flex items-center gap-2.5 text-foreground/90">
                  <Clock className="size-4 shrink-0 text-primary" weight="duotone" />
                  <span className="tabular-nums">
                    {detailCourse.startTime} – {detailCourse.endTime}
                  </span>
                </div>
                <div className="flex items-center gap-2.5 text-foreground/90">
                  <MapPin className="size-4 shrink-0 text-primary" weight="duotone" />
                  <span>{detailCourse.classroom || "未填写教室"}</span>
                </div>
                <div className="flex items-center gap-2.5 text-foreground/90">
                  <User className="size-4 shrink-0 text-primary" weight="duotone" />
                  <span>{detailCourse.teacher || "未填写授课教师"}</span>
                </div>
              </div>
              <DialogFooter className="gap-2 sm:justify-between">
                <Button
                  variant="ghost"
                  className="text-[var(--status-danger)] hover:bg-rose-500/10 hover:text-[var(--status-danger)]"
                  onClick={() => {
                    setDeleteTarget(detailCourse);
                    setDetailCourse(null);
                  }}
                >
                  <Trash className="mr-1.5 size-4" />
                  删除课程
                </Button>
                <div className="flex items-center gap-2">
                  <Button
                    variant="secondary"
                    onClick={() => openEditCourse(detailCourse)}
                  >
                    <PencilSimple className="mr-1.5 size-4" />
                    编辑课程
                  </Button>
                  <Button variant="outline" onClick={() => setDetailCourse(null)}>
                    关闭
                  </Button>
                </div>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* 删除确认弹窗（防止误点一次即删） */}
      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className="border border-border bg-[var(--surface-elevated)] text-foreground backdrop-blur-2xl sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>删除这门课程？</DialogTitle>
            <DialogDescription>
              将从课表中移除「{deleteTarget?.courseName}」（
              {deleteTarget ? `${weekdays[deleteTarget.weekday - 1]} ${deleteTarget.period}` : ""}
              ）。
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)} disabled={deleting}>
              取消
            </Button>
            <Button variant="destructive" onClick={() => void confirmRemoveCourse()} disabled={deleting}>
              {deleting ? "删除中…" : "确认删除"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

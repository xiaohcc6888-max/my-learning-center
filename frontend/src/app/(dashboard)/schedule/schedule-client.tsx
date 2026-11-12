"use client";

import { useMemo, useState } from "react";
import { CalendarBlank, FilePdf, ImageSquare, Plus, Trash, X } from "@phosphor-icons/react";
import { getPeriodRange, SCHEDULE_PERIODS } from "@/lib/course-schedule";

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
const emptyDraft: DraftCourse = { weekday: 1, courseName: "", period: "第1节", startTime: "08:05", endTime: "08:50", classroom: "", teacher: "" };
const ROW_HEIGHT = 88;
const courseColors = [
  "border-rose-200/70 bg-rose-300/90 text-slate-950",
  "border-sky-200/70 bg-sky-300/90 text-slate-950",
  "border-emerald-200/70 bg-emerald-300/90 text-slate-950",
  "border-amber-100/70 bg-amber-300/90 text-slate-950",
  "border-violet-200/70 bg-violet-300/90 text-slate-950",
  "border-cyan-200/70 bg-cyan-300/90 text-slate-950",
  "border-orange-100/70 bg-orange-300/90 text-slate-950",
];
const dayDots = ["bg-rose-300", "bg-sky-300", "bg-emerald-300", "bg-amber-300", "bg-violet-300", "bg-cyan-300", "bg-orange-300"];

export function ScheduleClient({ initialCourses }: { initialCourses: Course[] }) {
  const [courses, setCourses] = useState<Course[]>(initialCourses);
  const [draft, setDraft] = useState<DraftCourse>(emptyDraft);
  const [showForm, setShowForm] = useState(false);
  const [parsed, setParsed] = useState<DraftCourse[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [lastImportedCount, setLastImportedCount] = useState(0);
  const [importProgress, setImportProgress] = useState<{ completed: number; total: number } | null>(null);
  const grouped = useMemo(() => weekdays.map((_, index) => courses.filter((course) => course.weekday === index + 1)), [courses]);

  function openEmptySlot(weekday: number, period: typeof SCHEDULE_PERIODS[number]) {
    setDraft({ ...emptyDraft, weekday, period: period.label, startTime: period.startTime, endTime: period.endTime });
    setShowForm(true);
  }

  async function addCourse(event: React.FormEvent) {
    event.preventDefault(); setBusy(true); setMessage("");
    const response = await fetch("/api/schedule", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(draft) });
    const data = await response.json();
    if (!response.ok) setMessage(data.error ?? "添加失败");
    else { setCourses((current) => [...current, data.course]); setDraft(emptyDraft); setShowForm(false); }
    setBusy(false);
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
      // 一次把全部文件交给后端，后端会合并识别结果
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
        setMessage(warnings.join("；") || "文件已识别，但没有找到“星期 + 节次 + 课程名”格式。支持表格课表（横表头星期）和列表课表。");
      } else {
        setParsed(allCourses);
        const warning = warnings.length ? `；${warnings.join("；")}` : "";
        setMessage(`已从 ${files.length} 个文件识别出 ${allCourses.length} 门课程，请核对后保存${warning}。`);
      }
    } catch {
      setMessage("课表识别服务暂时不可用，请确认开发服务器正在运行后重试。");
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
    for (const course of parsed) {
      const response = await fetch("/api/schedule", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(course) });
      if (response.ok) saved.push((await response.json()).course);
    }
    setCourses((current) => [...current, ...saved]); setParsed([]); setLastImportedCount(0); setMessage(`已保存 ${saved.length} 门课程。`); setBusy(false);
  }

  async function removeCourse(id: string) {
    const response = await fetch(`/api/schedule/${id}`, { method: "DELETE" });
    if (response.ok) setCourses((current) => current.filter((course) => course.id !== id));
  }

  return (
    <div className="product-page product-page--redesigned space-y-6">
      <section className="flex flex-col gap-5 rounded-2xl border border-white/10 bg-black/15 p-6 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="flex items-center gap-2 text-primary"><CalendarBlank className="size-5" weight="duotone" /><span className="text-xs font-medium">我的课程安排</span></div>
          <h1 className="mt-3 text-3xl font-semibold text-white">个人课表</h1>
          <p className="mt-2 text-sm text-white/45">按星期和时间段查看学校课程；支持表格课表、列表课表截图，可一次批量导入多张。</p>
        </div>
        <div className="flex flex-wrap items-stretch gap-3">
          <label
            data-tour="schedule-import"
            onDragEnter={(event) => { event.preventDefault(); if (!busy) setIsDragging(true); }}
            onDragOver={(event) => { event.preventDefault(); if (!busy) setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onDropCapture={handleDrop}
            onPaste={handlePaste}
            aria-label="拖入多张课表图片或点击选择文件"
            className={`group flex min-h-[76px] min-w-[290px] cursor-pointer items-center gap-3 rounded-xl border border-dashed px-4 py-3 transition ${isDragging ? "border-primary bg-primary/20 shadow-[0_0_0_3px_color-mix(in_srgb,var(--primary)_18%,transparent)]" : "border-primary/35 bg-primary/10 hover:border-primary/65 hover:bg-primary/15"} ${busy ? "cursor-wait opacity-75" : ""}`}
          >
            <span className={`flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/15 text-primary transition ${isDragging ? "scale-105" : "group-hover:scale-105"}`}>
              <span className="flex items-center gap-0.5"><FilePdf className="size-4" weight="duotone" /><ImageSquare className="size-4" weight="duotone" /></span>
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-primary">{busy ? `正在识别 ${importProgress ? `${importProgress.completed}/${importProgress.total}` : ""} 个文件…` : isDragging ? "松开即可导入" : "拖入多张课表截图"}</span>
              <span className="mt-1 block text-[11px] leading-4 text-white/45">或点击选择 PDF / JPG / PNG · 最多 12 个；也支持粘贴图片</span>
            </span>
            <input type="file" multiple accept="application/pdf,.pdf,image/jpeg,.jpg,.jpeg,image/png,.png" className="hidden" onChange={importScheduleFile} disabled={busy} />
          </label>
          <button onClick={() => setShowForm((value) => !value)} className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:bg-primary/90"><Plus className="size-4" weight="bold" />添加课程</button>
        </div>
      </section>

      {message && <p className="rounded-xl border border-primary/20 bg-primary/10 px-4 py-3 text-sm text-primary">{message}</p>}

      {showForm && <form onSubmit={addCourse} className="grid gap-3 rounded-2xl border border-white/10 bg-black/15 p-5 md:grid-cols-4">
        <label className="text-xs text-white/55">星期<select value={draft.weekday} onChange={(e) => setDraft({ ...draft, weekday: Number(e.target.value) })} className="mt-2 h-10 w-full rounded-lg border border-white/10 bg-white/5 px-3 text-sm text-white">{weekdays.map((day, index) => <option key={day} value={index + 1} className="bg-slate-900">{day}</option>)}</select></label>
        <label className="text-xs text-white/55">课程名称<input required value={draft.courseName} onChange={(e) => setDraft({ ...draft, courseName: e.target.value })} placeholder="例如：高等数学" className="mt-2 h-10 w-full rounded-lg border border-white/10 bg-white/5 px-3 text-sm text-white placeholder:text-white/25" /></label>
        <label className="text-xs text-white/55">节次<input required value={draft.period} onChange={(e) => setDraft({ ...draft, period: e.target.value })} placeholder="第1-2节" className="mt-2 h-10 w-full rounded-lg border border-white/10 bg-white/5 px-3 text-sm text-white placeholder:text-white/25" /></label>
        <label className="text-xs text-white/55">教室<input value={draft.classroom ?? ""} onChange={(e) => setDraft({ ...draft, classroom: e.target.value })} placeholder="例如：A101" className="mt-2 h-10 w-full rounded-lg border border-white/10 bg-white/5 px-3 text-sm text-white placeholder:text-white/25" /></label>
        <label className="text-xs text-white/55">开始时间<input required type="time" value={draft.startTime} onChange={(e) => setDraft({ ...draft, startTime: e.target.value })} className="mt-2 h-10 w-full rounded-lg border border-white/10 bg-white/5 px-3 text-sm text-white" /></label>
        <label className="text-xs text-white/55">结束时间<input required type="time" value={draft.endTime} onChange={(e) => setDraft({ ...draft, endTime: e.target.value })} className="mt-2 h-10 w-full rounded-lg border border-white/10 bg-white/5 px-3 text-sm text-white" /></label>
        <label className="text-xs text-white/55">教师<input value={draft.teacher ?? ""} onChange={(e) => setDraft({ ...draft, teacher: e.target.value })} placeholder="可选" className="mt-2 h-10 w-full rounded-lg border border-white/10 bg-white/5 px-3 text-sm text-white placeholder:text-white/25" /></label>
        <button disabled={busy} className="mt-5 h-10 rounded-lg bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-50">保存课程</button>
      </form>}

      {parsed.length > 0 && <section className="rounded-2xl border border-primary/25 bg-primary/5 p-5">
        <div className="flex items-center justify-between"><div><h2 className="font-semibold text-white">课表识别结果</h2><p className="mt-1 text-xs text-white/40">已合并本次导入的 {lastImportedCount || "多个"} 个文件，请核对后保存；重复课程会原样保留。</p></div><button onClick={() => { setParsed([]); setLastImportedCount(0); }} aria-label="关闭识别结果"><X className="size-5 text-white/50" /></button></div>
        <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[820px] text-left text-sm"><thead className="text-xs text-white/40"><tr><th className="pb-2">星期</th><th>课程名称</th><th>节次</th><th>时间</th><th>教室</th><th>教师</th></tr></thead><tbody>{parsed.map((course, index) => <tr key={`${course.courseName}-${index}`} className="border-t border-white/8"><td className="py-2">{weekdays[course.weekday - 1]}</td><td><input value={course.courseName} onChange={(e) => setParsed((all) => all.map((item, i) => i === index ? { ...item, courseName: e.target.value } : item))} className="w-full bg-transparent text-white outline-none" /></td><td>{course.period || "未识别"}</td><td>{course.startTime}–{course.endTime}</td><td>{course.classroom || "—"}</td><td>{course.teacher || "—"}</td></tr>)}</tbody></table></div>
        <button disabled={busy} onClick={saveParsed} className="mt-4 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50">确认保存 {parsed.length} 门课程</button>
      </section>}

      <section data-tour="schedule-grid" className="rounded-2xl border border-white/10 bg-black/15 p-4 md:p-5">
        <div className="flex flex-col gap-1 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="text-base font-semibold text-white">空白课表模板</h2>
            <p className="mt-1 text-xs text-white/40">示例图片只用于参考版式，当前模板没有预置任何课程。</p>
          </div>
          <span className="text-xs text-primary/75">12 个时间段 · 周一至周日</span>
        </div>

        <div className="mt-4 overflow-x-auto rounded-xl border border-white/10">
          <div className="min-w-[1080px]">
            <div className="grid grid-cols-[92px_repeat(7,minmax(130px,1fr))] border-b border-white/10 bg-white/[0.04]">
              <div className="flex h-14 items-center justify-center text-xs font-medium text-white/40">时间</div>
              {weekdays.map((day, index) => <div key={day} className="flex h-14 items-center justify-center border-l border-white/8 text-sm font-semibold text-white"><span className={`mr-2 size-2 rounded-full ${dayDots[index]}`} />{day}</div>)}
            </div>
            <div className="grid grid-cols-[92px_repeat(7,minmax(130px,1fr))]">
              <div className="bg-black/10">
                {SCHEDULE_PERIODS.map((period) => <div key={period.number} style={{ height: ROW_HEIGHT }} className="flex flex-col justify-center border-b border-white/8 px-2 text-center"><span className="text-xs font-medium text-white/65">{period.label}</span><span className="mt-1 text-[10px] tabular-nums text-white/35">{period.startTime}</span><span className="text-[10px] tabular-nums text-white/35">{period.endTime}</span></div>)}
              </div>
              {grouped.map((dayCourses, dayIndex) => <div key={weekdays[dayIndex]} className="relative border-l border-white/8" style={{ height: ROW_HEIGHT * SCHEDULE_PERIODS.length }}>
                {SCHEDULE_PERIODS.map((period) => <button key={period.number} type="button" onClick={() => openEmptySlot(dayIndex + 1, period)} aria-label={`添加${weekdays[dayIndex]}${period.label}`} style={{ height: ROW_HEIGHT }} className="group block w-full border-b border-white/8 bg-white/[0.012] text-transparent transition hover:bg-primary/[0.08] focus-visible:bg-primary/[0.12]"><span className="rounded-md border border-dashed border-white/0 px-2 py-1 text-[10px] text-white/0 transition group-hover:border-primary/30 group-hover:text-primary/75">+ 添加</span></button>)}
                {dayCourses.map((course) => {
                  const range = getPeriodRange(course.period) ?? [1, 1];
                  const top = (range[0] - 1) * ROW_HEIGHT + 4;
                  const height = (range[1] - range[0] + 1) * ROW_HEIGHT - 8;
                  return (
                    <article
                      key={course.id}
                      style={{ top, height }}
                      title={`${course.courseName}\n${course.period} ${course.startTime}–${course.endTime}${course.classroom ? `\n${course.classroom}` : ""}${course.teacher ? `\n${course.teacher}` : ""}`}
                      className={`group absolute inset-x-1 overflow-hidden rounded-xl border p-2 shadow-lg shadow-black/10 ${courseColors[dayIndex]}`}
                    >
                      <div className="flex items-start justify-between gap-1">
                        <h3 className="line-clamp-3 text-[11px] font-bold leading-3.5 text-slate-950">{course.courseName}</h3>
                        <button onClick={() => removeCourse(course.id)} aria-label={`删除${course.courseName}`} className="shrink-0 rounded p-0.5 text-slate-950/55 transition hover:bg-black/10 hover:text-slate-950"><Trash className="size-3.5" /></button>
                      </div>
                      <p className="mt-1 text-[10px] font-semibold text-slate-950/90">{course.period}</p>
                      <p className="text-[10px] tabular-nums text-slate-950/85">{course.startTime}–{course.endTime}</p>
                      {course.classroom && <p className="mt-0.5 text-[10px] leading-3.5 font-medium text-slate-950/85 break-all">{course.classroom}</p>}
                      {course.teacher && <p className="mt-0.5 text-[10px] leading-3.5 font-medium text-slate-950/85">{course.teacher}</p>}
                    </article>
                  );
                })}
              </div>)}
            </div>
          </div>
        </div>
        <p className="mt-3 text-[11px] text-white/30">点击任意空白时间格，可以直接带入星期、节次和时间，再填写课程名称。</p>
      </section>
      <p className="text-xs text-white/30">支持 PDF、JPG、JPEG、PNG；可识别表格课表（横表头星期）和列表课表，支持一次拖入/选择多张批量导入。</p>
    </div>
  );
}

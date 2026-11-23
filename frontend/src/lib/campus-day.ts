import { isValidCourseName, SCHEDULE_PERIODS } from "./course-schedule";

export interface DayCourse {
  weekday: number;
  courseName: string;
  period: string;
  startTime: string;
  endTime: string;
  classroom?: string | null;
}

const minutes = (time: string) => {
  const match = /^(\d{2}):(\d{2})$/.exec(time);
  if (!match) return NaN;
  const hour = Number(match[1]), minute = Number(match[2]);
  return hour < 24 && minute < 60 ? hour * 60 + minute : NaN;
};

export function getDayGreeting(minute: number) {
  if (minute < 300 || minute >= 1350) return { phase: "night", title: "夜深了，今天先到这里吧。", sentence: "把没做完的事记下来，明天再接着开始。" };
  if (minute < 480) return { phase: "dawn", title: "起得真早，新的一天开始了。", sentence: "先喝口水，再选一件今天最想完成的小事。" };
  if (minute < 690) return { phase: "morning", title: "早上好，给今天一个清晰的开始。", sentence: "从一节课、一页笔记，或一道还没弄懂的题开始。" };
  if (minute < 840) return { phase: "noon", title: "中午好，也给自己留一点休息。", sentence: "吃好午饭，放松一会儿，下午再慢慢进入状态。" };
  if (minute < 1020) return { phase: "afternoon", title: "下午好，先做好眼前这一件事。", sentence: "不必一口气做完所有事，完成一小步也很好。" };
  if (minute < 1140) return { phase: "evening", title: "傍晚了，让今天的节奏缓一缓。", sentence: "看看已经完成的事，再决定今晚想留给什么。" };
  return { phase: "night", title: "晚上好，安静地学一点。", sentence: "整理今天的收获，也记得给休息留出时间。" };
}

/** Uses the timetable already configured in this project; not an attendance inference. */
export function getCampusDay(now: number, courses: DayCourse[] = [], loaded = true) {
  const local = new Date(now + 8 * 3600000);
  const minute = local.getUTCHours() * 60 + local.getUTCMinutes() + local.getUTCSeconds() / 60;
  const weekday = local.getUTCDay() || 7;
  const today = courses.filter((c) => c.weekday === weekday && isValidCourseName(c.courseName) && Number.isFinite(minutes(c.startTime)) && minutes(c.endTime) > minutes(c.startTime)).sort((a, b) => minutes(a.startTime) - minutes(b.startTime));
  const current = today.find((c) => minutes(c.startTime) <= minute && minute < minutes(c.endTime));
  const slot = SCHEDULE_PERIODS.find((p) => minutes(p.startTime) <= minute && minute < minutes(p.endTime));
  const next = SCHEDULE_PERIODS.find((p) => minutes(p.startTime) > minute);
  const previous = [...SCHEDULE_PERIODS].reverse().find((p) => minutes(p.endTime) <= minute);
  const remaining = (target: number) => Math.max(1, Math.ceil(target - minute));
  let title: string, detail: string, until = "", kind = "rest";

  if (loaded && weekday >= 6 && !today.length) {
    title = "周末自习"; detail = "今天没有排课，按自己的节奏安排。";
  } else if (previous && next && minutes(next.startTime) - minutes(previous.endTime) <= 30 && minute >= minutes(previous.endTime) && minute < minutes(next.startTime)) {
    title = `第${previous.number}节课间`; detail = `${previous.endTime}–${next.startTime}`;
    until = `距第${next.number}节还有 ${remaining(minutes(next.startTime))} 分钟`; kind = "break";
  } else if (current) {
    title = slot ? `第${slot.number}节课` : current.period;
    detail = [current.courseName, current.classroom].filter(Boolean).join(" · ");
    until = `距本节结束 ${remaining(slot ? Math.min(minutes(slot.endTime), minutes(current.endTime)) : minutes(current.endTime))} 分钟`; kind = "class";
  } else if (slot) {
    title = `第${slot.number}节课时`; detail = `${slot.startTime}–${slot.endTime}${loaded ? " · 当前未排课" : ""}`;
    until = `距本节结束 ${remaining(minutes(slot.endTime))} 分钟`; kind = "period";
  } else if (!previous && next && minute < 300) {
    title = "夜间休息"; detail = "新一天的课程还未开始。";
  } else if (!previous && next) {
    title = "早间准备"; detail = `第一节 ${next.startTime} 开始`;
    until = `还有 ${remaining(minutes(next.startTime))} 分钟`;
  } else if (previous && next) {
    title = previous.number === 5 ? "午间休息" : `第${previous.number}节课后`;
    detail = `第${next.number}节 ${next.startTime} 开始`;
    until = `还有 ${remaining(minutes(next.startTime))} 分钟`;
  } else {
    title = "今日课时已结束"; detail = "接下来是自己的时间。";
  }
  return { title, detail, until, kind, greeting: getDayGreeting(minute), weekday };
}

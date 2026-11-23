export const SCHEDULE_PERIODS = [
  { number: 1, label: "第1节", startTime: "08:05", endTime: "08:50" },
  { number: 2, label: "第2节", startTime: "08:50", endTime: "09:35" },
  { number: 3, label: "第3节", startTime: "09:45", endTime: "10:30" },
  { number: 4, label: "第4节", startTime: "10:40", endTime: "11:25" },
  { number: 5, label: "第5节", startTime: "11:25", endTime: "12:10" },
  { number: 6, label: "第6节", startTime: "13:20", endTime: "14:05" },
  { number: 7, label: "第7节", startTime: "14:10", endTime: "14:55" },
  { number: 8, label: "第8节", startTime: "15:05", endTime: "15:50" },
  { number: 9, label: "第9节", startTime: "15:55", endTime: "16:40" },
  { number: 10, label: "第10节", startTime: "18:00", endTime: "18:45" },
  { number: 11, label: "第11节", startTime: "18:50", endTime: "19:35" },
  { number: 12, label: "第12节", startTime: "19:40", endTime: "20:25" },
] as const;

export function getPeriodRange(value: string): [number, number] | null {
  const matches = value.match(/(\d+)\s*(?:[-—至]\s*(\d+))?/);
  if (!matches) return null;
  const start = Number(matches[1]);
  const end = Number(matches[2] ?? matches[1]);
  if (start < 1 || end > SCHEDULE_PERIODS.length || end < start) return null;
  return [start, end];
}

export function isValidCourseName(value: string) {
  const name = value.trim();
  if (!name || /^第\s*\d*\s*(?:[-—至]\s*\d*\s*)?节?$/.test(name)) return false;
  return !/(?:周数|校区|场地|教师|教学班|学班)/.test(name);
}

export function periodLabel(range: [number, number]) {
  return range[0] === range[1] ? `第${range[0]}节` : `第${range[0]}-${range[1]}节`;
}

export function inferPeriodLabel(startTime: string, endTime: string) {
  const match = SCHEDULE_PERIODS.find((slot) => slot.startTime === startTime && slot.endTime === endTime);
  return match?.label ?? "";
}

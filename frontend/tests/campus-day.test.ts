import test from "node:test";
import assert from "node:assert/strict";
import { getCampusDay, getDayGreeting, type DayCourse } from "../src/lib/campus-day";

const at = (time: string, date = "2026-11-13") => Date.parse(`${date}T${time}+08:00`);
const course: DayCourse = { weekday: 5, courseName: "程序开发", period: "第1-4节", startTime: "08:05", endTime: "11:25", classroom: "教学楼 201" };

test("class intervals are half open, including contiguous periods", () => {
  assert.equal(getCampusDay(at("08:04:59")).title, "早间准备");
  assert.equal(getCampusDay(at("08:05:00")).title, "第1节课时");
  assert.equal(getCampusDay(at("08:49:59")).title, "第1节课时");
  assert.equal(getCampusDay(at("08:50:00")).title, "第2节课时");
});
test("breaks override a multi-period course and end exactly at the next bell", () => {
  assert.equal(getCampusDay(at("09:35:00"), [course]).title, "第2节课间");
  assert.equal(getCampusDay(at("09:44:59"), [course]).title, "第2节课间");
  assert.equal(getCampusDay(at("09:45:00"), [course]).title, "第3节课");
  assert.match(getCampusDay(at("10:00:00"), [course]).detail, /程序开发.*201/);
});
test("lunch, evening gap and last period boundaries", () => {
  assert.equal(getCampusDay(at("12:10:00")).title, "午间休息");
  assert.equal(getCampusDay(at("13:20:00")).title, "第6节课时");
  assert.equal(getCampusDay(at("16:40:00")).title, "第9节课后");
  assert.equal(getCampusDay(at("18:00:00")).title, "第10节课时");
  assert.equal(getCampusDay(at("20:25:00")).title, "今日课时已结束");
  assert.equal(getCampusDay(at("00:01:00")).title, "夜间休息");
});
test("missing or unavailable courses do not become an attendance claim", () => {
  assert.equal(getCampusDay(at("10:00:00")).kind, "period");
  assert.match(getCampusDay(at("10:00:00")).detail, /未排课/);
  assert.doesNotMatch(getCampusDay(at("10:00:00"), [], false).detail, /未排课/);
});
test("weekends respect real courses but an empty weekend stays independent", () => {
  assert.equal(getCampusDay(at("10:00:00", "2026-11-14")).title, "周末自习");
  assert.equal(getCampusDay(at("10:00:00", "2026-11-14"), [{ ...course, weekday: 6 }]).title, "第3节课");
});
test("a custom course outside the standard timetable is still displayed", () => {
  const extra = { ...course, period: "实践课", startTime: "12:30", endTime: "13:10" };
  assert.equal(getCampusDay(at("12:45:00"), [extra]).title, "实践课");
});
test("invalid imported duplicates never hide the real current course", () => {
  const invalid = { ...course, weekday: 2, courseName: "第节", period: "第3节", startTime: "09:45", endTime: "10:30", classroom: null };
  const valid = { ...invalid, courseName: "移动项目开发", classroom: "勤园21号楼103" };
  const result = getCampusDay(at("10:11:00", "2026-11-17"), [invalid, valid]);
  assert.equal(result.title, "第3节课");
  assert.equal(result.detail, "移动项目开发 · 勤园21号楼103");
});
test("greetings change at dawn, lunch, evening and bedtime", () => {
  assert.equal(getDayGreeting(299).phase, "night");
  assert.equal(getDayGreeting(300).phase, "dawn");
  assert.equal(getDayGreeting(480).phase, "morning");
  assert.equal(getDayGreeting(690).phase, "noon");
  assert.equal(getDayGreeting(840).phase, "afternoon");
  assert.equal(getDayGreeting(1020).phase, "evening");
  assert.equal(getDayGreeting(1140).phase, "night");
  assert.match(getDayGreeting(1350).title, /夜深/);
});

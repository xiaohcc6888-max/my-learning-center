"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { SunHorizon, Sun, Moon, CalendarBlank, ArrowUpRight } from "@phosphor-icons/react";
import { useCampusTime, beijingTime } from "./campus-time";
import { getCampusDay, type DayCourse } from "@/lib/campus-day";
import styles from "./campus-day-panel.module.css";

export function CampusDayPanel() {
  const { now } = useCampusTime();
  const [courses, setCourses] = useState<DayCourse[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      try {
        const response = await fetch("/api/schedule", { signal: controller.signal, cache: "no-store" });
        if (!response.ok) throw new Error("Timetable unavailable");
        const data = await response.json();
        if (!Array.isArray(data.courses)) throw new Error("Invalid timetable");
        setCourses(data.courses); setState("ready");
      } catch {
        if (!controller.signal.aborted) setState("error");
      }
    }
    void load();
    const refresh = () => { if (!document.hidden) void load(); };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => { controller.abort(); window.removeEventListener("focus", refresh); document.removeEventListener("visibilitychange", refresh); };
  }, []);
  const parts = now ? beijingTime(now) : null;
  const day = now ? getCampusDay(now, courses, state === "ready") : null;
  const Icon = day?.greeting.phase === "night" ? Moon : day?.greeting.phase === "dawn" || day?.greeting.phase === "evening" ? SunHorizon : Sun;
  const pad = (v: number) => String(v).padStart(2, "0");

  return <section className={styles.panel} aria-label="校园时间" data-campus-day>
    <div className={styles.clock}>
      <p className={styles.date}><CalendarBlank size={14} aria-hidden="true" />{parts ? `${parts.date}　星期${parts.weekday}` : "今天"}<span>北京时间</span></p>
      <time className={styles.time} aria-label={parts ? `北京时间 ${pad(parts.hour)}点${pad(parts.minute)}分${pad(parts.second)}秒` : "正在读取时间"}>
        {parts ? `${pad(parts.hour)}:${pad(parts.minute)}` : "--:--"}<span>{parts ? pad(parts.second) : "--"}</span>
      </time>
      <Link href="/schedule" className={styles.lesson} aria-label="查看课程表">
        <span className={styles.lessonTitle}>{day?.title ?? "课表时间"}<ArrowUpRight size={15} aria-hidden="true" /></span>
        <span className={styles.lessonDetail}>{day?.detail ?? "正在读取课表时间"}</span>
        {day?.until && <span className={styles.until}>{day.until}</span>}
      </Link>
      {state === "error" && <p className={styles.error}>课表暂未读取，正在按节次时间显示。</p>}
    </div>
    <div className={styles.greeting}>
      <Icon size={27} weight="light" aria-hidden="true" />
      <div><h2>{day?.greeting.title ?? "把时间留给今天。"}</h2><p>{day?.greeting.sentence ?? ""}</p></div>
    </div>
  </section>;
}

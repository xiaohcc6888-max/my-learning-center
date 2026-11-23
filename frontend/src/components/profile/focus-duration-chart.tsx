"use client";

import { useState } from "react";
import { ClockCountdown, Fire, TrendUp } from "@phosphor-icons/react";

export interface FocusDay {
  date: string;
  weekday: string;
  minutes: number;
  isToday: boolean;
}

function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} 分钟`;
  if (rest === 0) return `${hours} 小时`;
  return `${hours} 小时 ${rest} 分`;
}

function formatCompactDuration(minutes: number) {
  if (minutes < 60) return `${minutes} 分钟`;
  const hours = minutes / 60;
  if (hours < 100) return `${Number(hours.toFixed(hours < 10 ? 1 : 0))} 小时`;
  if (hours < 1000) return `${Math.round(hours)} 小时`;
  return `${Number((hours / 1000).toFixed(1))}k 小时`;
}

function formatCompactCount(count: number) {
  return new Intl.NumberFormat("zh-CN", {
    notation: count >= 1000 ? "compact" : "standard",
    maximumFractionDigits: 1,
  }).format(count);
}

function formatDate(dateStr: string) {
  const d = new Date(dateStr);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function FocusDurationChart({
  days,
  totalMinutes,
  sessionCount,
}: {
  days: FocusDay[];
  totalMinutes: number;
  sessionCount: number;
}) {
  const todayMinutes = days.find((day) => day.isToday)?.minutes ?? 0;
  const weekMinutes = days.reduce((sum, day) => sum + day.minutes, 0);
  const maxMinutes = Math.max(...days.map((day) => day.minutes), 60);
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const selectedDay = activeIdx !== null ? days[activeIdx] : null;

  return (
    <section className="product-panel overflow-hidden" aria-label="番茄钟时间轨迹">
      {/* 移动端与平板垂直堆叠，大屏（lg+）三栏横向展开，彻底修复窄屏挤压 */}
      <div className="grid grid-cols-1 items-stretch lg:grid-cols-12">
        {/* 左栏：说明标题 */}
        <div className="flex min-w-0 flex-col justify-center px-5 py-5 md:px-6 lg:col-span-3">
          <div className="flex items-center gap-2 text-primary">
            <ClockCountdown className="size-4" weight="duotone" />
            <p className="text-xs font-semibold">累计专注</p>
          </div>
          <h2 className="mt-2 text-lg font-semibold text-foreground">番茄钟时间轨迹</h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            每次完整专注结束后自动计入统计
          </p>
        </div>

        {/* 中栏：BoardUI 胶囊轨道 7 日柱状图 */}
        <div className="min-w-0 border-t border-border/60 px-5 py-5 lg:col-span-5 lg:border-l lg:border-t-0">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 text-xs">
              <span className="font-semibold text-foreground">最近 7 天</span>
              <span className="rounded-full bg-primary/12 px-2.5 py-0.5 font-medium text-primary">
                今日 {formatCompactDuration(todayMinutes)}
              </span>
            </div>
            <span className="text-xs text-muted-foreground">
              {selectedDay
                ? `${formatDate(selectedDay.date)} · ${formatDuration(selectedDay.minutes)}`
                : "点击或悬停查看单日时长"}
            </span>
          </div>

          <div
            className="grid h-[108px] grid-cols-7 gap-2.5 sm:gap-3"
            aria-label="最近七天专注时长柱状图"
          >
            {days.map((day, idx) => {
              const height =
                day.minutes === 0
                  ? 8
                  : Math.max(16, Math.round((day.minutes / maxMinutes) * 100));
              const isActive = activeIdx === idx;
              return (
                <button
                  key={day.date}
                  type="button"
                  onClick={() => setActiveIdx(isActive ? null : idx)}
                  onMouseEnter={() => setActiveIdx(idx)}
                  onMouseLeave={() => setActiveIdx(null)}
                  aria-label={`${formatDate(day.date)} 星期${day.weekday}：专注 ${formatDuration(day.minutes)}`}
                  className="group relative flex min-w-0 flex-col items-center focus-visible:outline-none"
                >
                  {/* 胶囊轨道背景（BoardUI 风格） */}
                  <div className="relative flex min-h-0 w-full max-w-[28px] flex-1 items-end overflow-hidden rounded-full bg-[var(--surface-track)] p-0.5">
                    <div
                      className={`w-full rounded-full transition-[height,background-color] duration-500 ${
                        day.isToday
                          ? "bg-primary shadow-sm"
                          : day.minutes > 0
                            ? "bg-primary/65 group-hover:bg-primary"
                            : "bg-primary/18"
                      }`}
                      style={{ height: `${height}%` }}
                    />
                  </div>
                  <span
                    className={`mt-2 text-xs transition-colors ${
                      day.isToday
                        ? "font-semibold text-primary"
                        : isActive
                          ? "font-medium text-foreground"
                          : "text-muted-foreground"
                    }`}
                  >
                    {day.weekday}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 右栏：3 项核心汇总 KPI */}
        <div className="grid grid-cols-3 border-t border-border/60 lg:col-span-4 lg:border-l lg:border-t-0">
          <Metric
            label="累计专注"
            value={formatCompactDuration(totalMinutes)}
            fullValue={formatDuration(totalMinutes)}
            icon={TrendUp}
          />
          <Metric
            label="本周专注"
            value={formatCompactDuration(weekMinutes)}
            fullValue={formatDuration(weekMinutes)}
            icon={Fire}
          />
          <Metric
            label="完整番茄"
            value={`${formatCompactCount(sessionCount)} 次`}
            fullValue={`${sessionCount} 次完整番茄`}
            icon={ClockCountdown}
          />
        </div>
      </div>
    </section>
  );
}

function Metric({
  label,
  value,
  fullValue,
  icon: Icon,
}: {
  label: string;
  value: string;
  fullValue: string;
  icon: typeof ClockCountdown;
}) {
  return (
    <div
      title={fullValue}
      className="flex min-w-0 flex-col items-center justify-center border-l border-border/60 px-2.5 py-5 text-center first:border-l-0 sm:px-3"
    >
      <span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary">
        <Icon className="size-4" weight="duotone" />
      </span>
      <p className="mt-2.5 max-w-full truncate font-sans text-sm font-semibold tabular-nums text-foreground sm:text-base">
        {value}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

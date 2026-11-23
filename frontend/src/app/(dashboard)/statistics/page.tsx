import Link from "next/link";
import { requireAuth } from "@/lib/auth-utils";
import { backendFetch } from "@/lib/backend";
import type { User, Plan, PlanTask, StudyRecord, Checkin } from "@/types/models";
import { startOfDay, endOfDay, format, subDays } from "date-fns";
import { CalendarCheck, ChartLineUp, Star, Lightning, CheckCircle, ArrowRight } from "@phosphor-icons/react/dist/ssr";
import { ProfileHeader } from "@/components/profile/profile-header";
import { FocusDurationChart, type FocusDay } from "@/components/profile/focus-duration-chart";

export default async function ProfilePage() {
  const user = await requireAuth();
  const now = new Date();

  const view = await backendFetch<{user:User;plans:(Plan & {tasks:PlanTask[]})[];focusRecords:StudyRecord[];checkins:Checkin[]}>("/views/statistics");
  const fullUser = view.user;
  const plans = view.plans;

  const totalTasks = plans.reduce((s, p) => s + p.tasks.length, 0);
  const doneTasks = plans.reduce((s, p) => s + p.tasks.filter((t) => t.status === "done").length, 0);
  const progress = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;

  // 加入天数
  const joinDays = fullUser?.createdAt
    ? Math.floor((now.getTime() - fullUser.createdAt.getTime()) / 86400000)
    : 0;

  // 今日完成
  const todayStart = startOfDay(now);
  const todayEnd = endOfDay(now);
  const todayDone = plans.flatMap((p) =>
    p.tasks.filter((t) => t.status === "done" && t.completedAt && t.completedAt >= todayStart && t.completedAt <= todayEnd)
  ).length;

  // 完整番茄钟记录：累计数据 + 最近 7 天趋势
  const focusRangeStart = startOfDay(subDays(now, 6));
  const allFocus = view.focusRecords.filter((r) => r.checkinId?.startsWith("focus-"));
  const focusTotal = { _sum: { totalMinutes: allFocus.reduce((sum,r) => sum+r.totalMinutes,0) }, _count: { _all: allFocus.length } };
  const focusRecords = allFocus.filter((r) => r.date >= focusRangeStart);
  const focusByDate = new Map<string, number>();
  for (const record of focusRecords) {
    const key = format(record.date, "yyyy-MM-dd");
    focusByDate.set(key, (focusByDate.get(key) ?? 0) + record.totalMinutes);
  }
  const weekdayLabels = ["日", "一", "二", "三", "四", "五", "六"];
  const focusDays: FocusDay[] = Array.from({ length: 7 }, (_, index) => {
    const date = subDays(now, 6 - index);
    const key = format(date, "yyyy-MM-dd");
    return {
      date: key,
      weekday: weekdayLabels[date.getDay()],
      minutes: Math.round(focusByDate.get(key) ?? 0),
      isToday: index === 6,
    };
  });

  // 连续活跃：合并打卡日期 + 任务完成日期
  const checkins = view.checkins;
  const allActiveDates = new Set<string>();
  for (const c of checkins) {
    allActiveDates.add(format(c.checkinDate, "yyyy-MM-dd"));
  }
  for (const plan of plans) {
    for (const t of plan.tasks) {
      if (t.status === "done" && t.completedAt) allActiveDates.add(format(t.completedAt, "yyyy-MM-dd"));
    }
  }
  let streakDays = 0;
  // Count from today, or from yesterday if today has no activity yet.
  // This keeps a streak visible during the start of a new day.
  let cursor = now;
  if (!allActiveDates.has(format(cursor, "yyyy-MM-dd"))) cursor = subDays(cursor, 1);
  while (allActiveDates.has(format(cursor, "yyyy-MM-dd"))) {
    streakDays++;
    cursor = subDays(cursor, 1);
  }

  const overview = [
    { label: "加入天数", value: String(joinDays), unit: "天", icon: CalendarCheck },
    { label: "连续活跃", value: String(streakDays), unit: "天", icon: Lightning },
    { label: "任务完成率", value: String(progress), unit: "%", icon: ChartLineUp },
  ];

  return (
    <div className="product-page product-page--redesigned space-y-6">
      <ProfileHeader
        user={{
          name: fullUser?.name ?? user.name,
          email: fullUser?.email ?? user.email,
          bio: fullUser?.bio ?? null,
          image: fullUser?.image ?? null,
          createdAt: fullUser?.createdAt ?? new Date(),
        }}
      />

      {/* 概览 */}
      <section className="product-metrics grid grid-cols-1 sm:grid-cols-3" aria-label="核心学习指标">
        {overview.map((item, i) => (
          <div
            key={item.label}
            className={`product-metric flex items-center gap-3.5 ${i > 0 ? "border-t border-border sm:border-t-0" : ""}`}
          >
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
              <item.icon className="size-5" weight="duotone" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-medium text-muted-foreground">{item.label}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">
                {item.value}
                <span className="ml-1 text-xs font-normal text-muted-foreground">{item.unit}</span>
              </p>
            </div>
          </div>
        ))}
      </section>

      <div className="grid gap-5 lg:grid-cols-[1.25fr_.75fr]">
        <section className="product-panel p-5 md:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-foreground">学习完成度</h2>
              <p className="mt-1 text-xs text-muted-foreground">所有学习计划的任务累计完成情况</p>
            </div>
            <span className="text-3xl font-semibold tabular-nums text-foreground">
              {progress}
              <span className="ml-0.5 text-sm font-normal text-muted-foreground">%</span>
            </span>
          </div>
          <div className="mt-7 h-2.5 overflow-hidden rounded-full bg-[var(--surface-track)]">
            <div
              className="h-full rounded-full bg-primary transition-all duration-700"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="mt-3 flex items-center justify-between text-xs font-medium text-muted-foreground">
            <span>已完成 {doneTasks} 项</span>
            <span>待推进 {Math.max(totalTasks - doneTasks, 0)} 项</span>
          </div>
        </section>

        <section className="product-panel flex flex-col justify-between p-5 md:p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground">今日状态</h2>
            {todayDone > 0 ? (
              <CheckCircle className="size-5 text-primary" weight="fill" />
            ) : (
              <Star className="size-5 text-primary" weight="duotone" />
            )}
          </div>
          <div className="my-4 flex flex-1 flex-col justify-center">
            <p className="text-2xl font-semibold text-foreground">{todayDone > 0 ? "节奏稳定，继续保持" : "准备开启今天"}</p>
            <p className="mt-2 text-xs leading-6 text-muted-foreground">
              把今天最重要的一步落到实处，进步会在积累中显现。
            </p>
          </div>
          <p className="border-t border-border/60 pt-3 text-xs font-medium leading-6 text-foreground/85">
            {todayDone > 0
              ? `今日已完成 ${todayDone} 项任务 · 连续 ${streakDays} 天活跃 · 共 ${plans.length} 个计划`
              : `今日暂未勾选计划任务 · 当前有 ${plans.length} 个进行中计划`}
          </p>
        </section>
      </div>

      <FocusDurationChart
        days={focusDays}
        totalMinutes={Math.round(focusTotal._sum.totalMinutes ?? 0)}
        sessionCount={focusTotal._count._all}
      />

      {/* 空状态：提供明确下一步入口 */}
      {plans.length === 0 && (
        <section className="product-panel border-dashed px-6 py-12 text-center">
          <p className="text-sm font-semibold text-foreground">还没有学习计划记录</p>
          <p className="mt-1.5 text-xs leading-6 text-muted-foreground">
            去学习计划页创建一个目标，或回到自习工作台开启一次番茄专注吧。
          </p>
          <Link
            href="/plans"
            className="mt-4 inline-flex h-10 items-center gap-1.5 rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90"
          >
            前往学习计划
            <ArrowRight className="size-3.5" weight="bold" />
          </Link>
        </section>
      )}
    </div>
  );
}

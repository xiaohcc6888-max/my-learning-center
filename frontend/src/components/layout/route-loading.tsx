"use client";

import { useScene, type Palette } from "@/context/scene-context";

export type RouteLoaderVariant =
  | "dashboard"
  | "schedule"
  | "plans"
  | "docs"
  | "statistics"
  | "default";

const THEME_EMBLEM_STYLE: Record<
  Palette,
  {
    accent: string;
    soft: string;
    orbGlow: string;
    cardBg: string;
    cardBorder: string;
  }
> = {
  ocean: {
    accent: "#0f6896",
    soft: "rgba(15, 104, 150, 0.22)",
    orbGlow: "radial-gradient(circle, rgba(56, 178, 214, 0.22) 0%, transparent 72%)",
    cardBg: "rgba(245, 251, 254, 0.9)",
    cardBorder: "rgba(19, 56, 79, 0.14)",
  },
  books: {
    accent: "#8c533c",
    soft: "rgba(140, 83, 60, 0.22)",
    orbGlow: "radial-gradient(circle, rgba(208, 152, 92, 0.22) 0%, transparent 72%)",
    cardBg: "rgba(253, 249, 242, 0.92)",
    cardBorder: "rgba(53, 41, 34, 0.14)",
  },
  stars: {
    accent: "#dce997",
    soft: "rgba(220, 233, 151, 0.24)",
    orbGlow: "radial-gradient(circle, rgba(168, 198, 255, 0.2) 0%, transparent 72%)",
    cardBg: "rgba(18, 29, 54, 0.88)",
    cardBorder: "rgba(238, 242, 251, 0.16)",
  },
  aurora: {
    accent: "#7fe0c2",
    soft: "rgba(127, 224, 194, 0.24)",
    orbGlow: "radial-gradient(circle, rgba(127, 224, 194, 0.24) 0%, transparent 72%)",
    cardBg: "rgba(18, 42, 54, 0.88)",
    cardBorder: "rgba(229, 245, 241, 0.16)",
  },
  mist: {
    accent: "#7d4e63",
    soft: "rgba(125, 78, 99, 0.22)",
    orbGlow: "radial-gradient(circle, rgba(182, 134, 156, 0.22) 0%, transparent 72%)",
    cardBg: "rgba(248, 243, 244, 0.92)",
    cardBorder: "rgba(56, 46, 61, 0.14)",
  },
  khaki: {
    accent: "#7b5826",
    soft: "rgba(123, 88, 38, 0.22)",
    orbGlow: "radial-gradient(circle, rgba(196, 162, 108, 0.22) 0%, transparent 72%)",
    cardBg: "rgba(250, 246, 237, 0.92)",
    cardBorder: "rgba(63, 50, 34, 0.14)",
  },
};

const ROUTE_META: Record<RouteLoaderVariant, { title: string; subtitle: string }> = {
  dashboard: { title: "自习空间", subtitle: "汇聚专注节奏与今日安排" },
  schedule: { title: "课程表", subtitle: "展开本周课节与日程坐标" },
  plans: { title: "学习计划", subtitle: "梳理阶段目标与任务路径" },
  docs: { title: "阅读与文档", subtitle: "展开笔记摘录与书页档案" },
  statistics: { title: "学习统计", subtitle: "汇总专注曲线与成长轨迹" },
  default: { title: "学习空间", subtitle: "正在静谧呈现" },
};

/** 5 大页面专属静谧微动效小图标（全部采用纯匀速旋转或柔光透明度呼吸，零位移、零缩放弹跳、绝不震动） */
function CalmRouteIcon({
  variant,
  accent,
  soft,
}: {
  variant: RouteLoaderVariant;
  accent: string;
  soft: string;
}) {
  if (variant === "dashboard") {
    return (
      <svg className="size-12 shrink-0" viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <circle cx="24" cy="24" r="19" stroke={soft} strokeWidth="1.6" />
        <circle cx="24" cy="24" r="12" stroke={soft} strokeWidth="1.4" strokeDasharray="3 4" />
        <g style={{ transformOrigin: "24px 24px", animation: "route-spinner-turn 2.6s linear infinite" }}>
          <path d="M24 5a19 19 0 0 1 16.4 9.5" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="24" cy="5" r="2.6" fill={accent} />
        </g>
        <circle cx="24" cy="24" r="3" fill={accent} style={{ animation: "route-soft-glow 1.8s ease-in-out infinite" }} />
      </svg>
    );
  }

  if (variant === "schedule") {
    return (
      <svg className="size-12 shrink-0" viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <rect x="7" y="10" width="34" height="30" rx="7" stroke={soft} strokeWidth="1.8" />
        <line x1="7" y1="19" x2="41" y2="19" stroke={soft} strokeWidth="1.5" />
        <line x1="16" y1="6.5" x2="16" y2="12.5" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
        <line x1="32" y1="6.5" x2="32" y2="12.5" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const col = i % 3;
          const row = Math.floor(i / 3);
          return (
            <rect
              key={i}
              x={13.5 + col * 8}
              y={23.5 + row * 7}
              width="5"
              height="4.2"
              rx="1.5"
              fill={accent}
              style={{
                animation: `route-soft-glow 1.5s ease-in-out ${i * 150}ms infinite`,
              }}
            />
          );
        })}
      </svg>
    );
  }

  if (variant === "plans") {
    return (
      <svg className="size-12 shrink-0" viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <path d="M10 31 C18 31, 18 17, 24 17 C30 17, 30 24, 38 24" stroke={soft} strokeWidth="2" strokeLinecap="round" />
        {[
          { cx: 10, cy: 31, delay: 0 },
          { cx: 24, cy: 17, delay: 280 },
          { cx: 38, cy: 24, delay: 560 },
        ].map((node, i) => (
          <g key={i}>
            <circle cx={node.cx} cy={node.cy} r="5.5" fill={soft} />
            <circle
              cx={node.cx}
              cy={node.cy}
              r="3.2"
              fill={accent}
              style={{
                animation: `route-soft-glow 1.6s ease-in-out ${node.delay}ms infinite`,
              }}
            />
          </g>
        ))}
      </svg>
    );
  }

  if (variant === "docs") {
    return (
      <svg className="size-12 shrink-0" viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <path
          d="M24 13 C20 10.5, 13 10.5, 8 12.5 V35.5 C13 33.5, 20 33.5, 24 36 C28 33.5, 35 33.5, 40 35.5 V12.5 C35 10.5, 28 10.5, 24 13 Z"
          stroke={soft}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <line x1="24" y1="13" x2="24" y2="36" stroke={soft} strokeWidth="1.5" />
        {[17.5, 22.5, 27.5].map((y, idx) => (
          <g key={y}>
            <line
              x1="12.5"
              y1={y}
              x2="20"
              y2={y}
              stroke={accent}
              strokeWidth="2"
              strokeLinecap="round"
              style={{ animation: `route-soft-glow 1.5s ease-in-out ${idx * 170}ms infinite` }}
            />
            <line
              x1="28"
              y1={y}
              x2="35.5"
              y2={y}
              stroke={accent}
              strokeWidth="2"
              strokeLinecap="round"
              style={{ animation: `route-soft-glow 1.5s ease-in-out ${(idx + 1) * 170}ms infinite` }}
            />
          </g>
        ))}
      </svg>
    );
  }

  if (variant === "statistics") {
    const bars = [
      { x: 10, h: 11 },
      { x: 17, h: 18 },
      { x: 24, h: 14 },
      { x: 31, h: 24 },
      { x: 38, h: 19 },
    ];
    return (
      <svg className="size-12 shrink-0" viewBox="0 0 48 48" fill="none" aria-hidden="true">
        <line x1="7" y1="37" x2="41" y2="37" stroke={soft} strokeWidth="1.6" strokeLinecap="round" />
        {bars.map((bar, idx) => (
          <rect
            key={bar.x}
            x={bar.x - 2}
            y={36 - bar.h}
            width="4"
            height={bar.h}
            rx="2"
            fill={accent}
            style={{
              animation: `route-soft-glow 1.5s ease-in-out ${idx * 150}ms infinite`,
            }}
          />
        ))}
      </svg>
    );
  }

  return (
    <svg className="size-11 shrink-0" viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <circle cx="24" cy="24" r="16" stroke={soft} strokeWidth="2" />
      <g style={{ transformOrigin: "24px 24px", animation: "route-spinner-turn 1.1s linear infinite" }}>
        <path d="M24 8a16 16 0 0 1 16 16" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
      </g>
    </svg>
  );
}

/**
 * 5 页面专属静谧微动效 × 6 主题自适应加载徽章：
 * - 零抖动、零左右位移、零弹跳缩放（仅柔和微光呼吸与匀速圆弧）；
 * - 延迟 160ms 温和淡入，配合 scrollbar-gutter: stable 做到完全无画面晃动。
 */
export function RouteTransitionLoader({ variant = "default" }: { variant?: RouteLoaderVariant }) {
  const { palette } = useScene();
  const theme = THEME_EMBLEM_STYLE[palette];
  const meta = ROUTE_META[variant];

  return (
    <div
      className="flex min-h-[calc(100dvh-5rem)] w-full items-center justify-center px-4 pt-20"
      role="status"
      aria-label={`正在呈现${meta.title}`}
    >
      <div
        className="route-emblem-shell relative flex min-w-[230px] flex-col items-center gap-3 rounded-3xl border px-7 py-6 text-center shadow-[0_20px_52px_-22px_rgba(12,26,42,0.24)]"
        style={{
          background: theme.cardBg,
          borderColor: theme.cardBorder,
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-5 -z-10 rounded-full opacity-90"
          style={{ background: theme.orbGlow }}
        />

        <CalmRouteIcon variant={variant} accent={theme.accent} soft={theme.soft} />

        <div className="space-y-0.5">
          <p className="text-sm font-semibold tracking-wide text-foreground">{meta.title}</p>
          <p className="text-xs text-muted-foreground">{meta.subtitle}</p>
        </div>
      </div>
      <span className="sr-only">正在呈现{meta.title}</span>
    </div>
  );
}

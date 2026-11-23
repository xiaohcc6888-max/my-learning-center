"use client";

import { useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useScene } from "@/context/scene-context";
import { THEME_SCENES, getThemeScene } from "@/lib/theme-scenes";
import {
  Popover,
  PopoverContent,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export function PaletteSwitch() {
  const { palette, setPalette } = useScene();
  const [open, setOpen] = useState(false);
  const reduceMotion = useReducedMotion();
  const current = getThemeScene(palette);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        aria-label={`页面背景：${current.label}`}
        className="group flex h-10 shrink-0 items-center gap-2 rounded-full border border-[var(--surface-card-border)] bg-[var(--surface-nav-bg)] p-1 pr-2.5 text-[var(--ws-ink)] shadow-[var(--surface-card-shadow)] backdrop-blur-xl transition duration-250 hover:-translate-y-0.5 hover:border-[var(--surface-nav-hover-border)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ws-accent)]"
      >
        <span className="relative block size-7 shrink-0 overflow-hidden rounded-full ring-1 ring-black/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.65)]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={current.thumb}
            alt=""
            className="size-full scale-110 object-cover transition-transform duration-500 group-hover:scale-125"
            style={{ objectPosition: current.objectPosition ?? "center center" }}
          />
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full ring-1 ring-inset ring-white/30"
          />
        </span>
        <span className="hidden whitespace-nowrap text-xs font-semibold tracking-[0.01em] lg:inline">
          {current.label}
        </span>
        <ChevronDown
          aria-hidden="true"
          className="size-3.5 text-[var(--ws-muted)] transition-transform duration-200 group-aria-expanded:rotate-180"
          strokeWidth={2.2}
        />
      </PopoverTrigger>

      <PopoverContent
        align="end"
        sideOffset={10}
        className="palette-popover-content max-h-[calc(100dvh-4.5rem)] w-[23.5rem] max-w-[calc(100vw-1.5rem)] gap-3 overflow-y-auto rounded-2xl border border-[var(--surface-panel-border)] bg-[var(--surface-elevated)] p-3 text-[var(--ws-ink)] shadow-[0_28px_68px_-18px_rgba(10,25,40,0.38)] ring-0 backdrop-blur-2xl sm:w-[25.5rem]"
      >
        <div className="flex items-start justify-between gap-2 px-1 pt-0.5">
          <div>
            <PopoverTitle className="text-sm font-semibold tracking-[0.01em] text-[var(--ws-ink)]">
              主题场景
            </PopoverTitle>
            <p className="mt-0.5 text-xs text-[var(--ws-muted)]">
              挑选此刻适合专注的学习氛围，背景与界面同步切换
            </p>
          </div>
          <span className="shrink-0 rounded-full border border-border/70 bg-foreground/[0.04] px-2.5 py-0.5 text-[11px] font-medium text-[var(--ws-muted)]">
            6 套主题
          </span>
        </div>

        <div className="palette-grid grid grid-cols-2 gap-2.5">
          {THEME_SCENES.map((option, index) => {
            const selected = option.value === palette;
            const isDark = option.tone === "dark";
            return (
              <motion.button
                key={option.value}
                type="button"
                aria-pressed={selected}
                initial={reduceMotion ? false : { opacity: 0, y: 8, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{
                  duration: reduceMotion ? 0.01 : 0.28,
                  delay: reduceMotion ? 0 : index * 0.03,
                  ease: [0.22, 1, 0.36, 1],
                }}
                whileHover={reduceMotion ? undefined : { y: -2 }}
                whileTap={reduceMotion ? undefined : { scale: 0.985 }}
                onClick={() => {
                  setPalette(option.value);
                  setOpen(false);
                }}
                className={cn(
                  "group relative flex flex-col overflow-hidden rounded-xl border text-left transition-[border-color,box-shadow] duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ws-accent)]",
                  selected
                    ? "border-[var(--ws-accent)] ring-2 ring-[var(--ws-accent)]/25 shadow-[0_12px_26px_-14px_color-mix(in_srgb,var(--ws-accent)_55%,transparent)]"
                    : "border-border/80 hover:border-[var(--ws-accent)]/55 hover:shadow-[0_12px_24px_-14px_rgba(15,30,45,0.28)]",
                )}
              >
                {/* 真实场景缩略封面（与切换后的全屏背景 1:1 严格一致） */}
                <span
                  className="relative block aspect-[16/9] w-full overflow-hidden"
                  style={{ background: option.fallbackGradient }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={option.thumb}
                    alt=""
                    loading="eager"
                    style={{ objectPosition: option.objectPosition ?? "center center" }}
                    className="size-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.06]"
                  />
                  {/* 微光边与角落可读性渐变 */}
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 bg-linear-to-t from-black/22 via-transparent to-white/10"
                  />

                  {/* 迷你界面氛围预览条：一眼感知浅色/深色玻璃卡片叠加效果 */}
                  <span
                    aria-hidden="true"
                    className={cn(
                      "absolute bottom-1.5 left-2 flex items-center gap-1 rounded-full border px-1.5 py-0.5 backdrop-blur-md",
                      isDark
                        ? "border-white/18 bg-[#0c1624]/65"
                        : "border-white/70 bg-white/75",
                    )}
                  >
                    <span
                      className="size-2 rounded-full"
                      style={{ backgroundColor: option.swatches[0] }}
                    />
                    <span
                      className={cn(
                        "h-1 w-6 rounded-full",
                        isDark ? "bg-white/65" : "bg-slate-700/55",
                      )}
                    />
                  </span>

                  {/* 右上角：选中对勾或浅/深色角标 */}
                  {selected ? (
                    <span className="absolute right-2 top-2 grid size-5 place-items-center rounded-full bg-[var(--ws-accent)] text-[var(--ws-on-accent)] shadow-sm">
                      <Check aria-hidden="true" className="size-3" strokeWidth={3} />
                    </span>
                  ) : (
                    <span
                      className={cn(
                        "absolute right-1.5 top-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-medium leading-none backdrop-blur-md",
                        isDark
                          ? "bg-black/45 text-white/85"
                          : "bg-white/78 text-slate-700",
                      )}
                    >
                      {isDark ? "深色" : "浅色"}
                    </span>
                  )}
                </span>

                {/* 底部信息栏 */}
                <span className="relative flex items-center justify-between gap-2 bg-[var(--surface-elevated)] px-2.5 py-2">
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-semibold text-[var(--ws-ink)]">
                      {option.label}
                    </span>
                    <span className="mt-0.5 block truncate text-[11px] text-[var(--ws-muted)]">
                      {option.hint}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center -space-x-1" aria-hidden="true">
                    <span
                      className="size-3 rounded-full ring-1 ring-black/10"
                      style={{ backgroundColor: option.swatches[0] }}
                    />
                    <span
                      className="size-3 rounded-full ring-1 ring-black/10"
                      style={{ backgroundColor: option.swatches[1] }}
                    />
                  </span>
                </span>
              </motion.button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}

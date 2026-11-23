"use client";

import { useRef, useState } from "react";
import { ArrowsOutSimple } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { FocusTimer, type PomodoroHandle } from "./focus-timer";

const focusPresets = [25, 45, 60];

export function PomodoroStation({
  immersive = false,
  onStart,
  quote,
}: {
  immersive?: boolean;
  onStart?: () => void;
  quote?: string;
}) {
  const timerRef = useRef<PomodoroHandle>(null);
  const [focusMinutes, setFocusMinutes] = useState(25);
  const breakMinutes = 5;

  if (immersive) {
    return (
      <FocusTimer
        ref={timerRef}
        focusMinutes={focusMinutes}
        breakMinutes={breakMinutes}
        onRestoreFocusMinutes={setFocusMinutes}
        immersive
      />
    );
  }

  return (
    <section
      className="flex h-full min-h-[480px] w-full flex-col rounded-2xl border border-[var(--surface-panel-border)] bg-[var(--surface-panel-bg)] p-5 shadow-[var(--surface-panel-shadow)] backdrop-blur-xl sm:min-h-[520px] sm:p-7"
      aria-label="专注计时"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-lg font-semibold tracking-[-0.01em] text-foreground">番茄专注</h2>
          <p className="mt-1 text-xs leading-5 text-muted-foreground sm:text-[13px]">
            把这一段时间留给眼前的这一件事
          </p>
        </div>
        {onStart && (
          <button
            type="button"
            onClick={onStart}
            title="进入沉浸模式"
            aria-label="进入沉浸模式"
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border border-border bg-foreground/[0.04] px-3.5 py-2 text-xs font-medium text-foreground transition hover:border-primary/40 hover:bg-primary/10 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <ArrowsOutSimple className="size-3.5" weight="bold" />
            沉浸模式
          </button>
        )}
      </div>

      <div className="mt-5 flex justify-center">
        <div className="relative flex items-center rounded-xl border border-border/80 bg-foreground/[0.04] p-1">
          {focusPresets.map((minutes) => (
            <motion.button
              key={minutes}
              type="button"
              onClick={() => setFocusMinutes(minutes)}
              whileTap={{ scale: 0.97 }}
              className={
                focusMinutes === minutes
                  ? "relative min-h-10 rounded-lg px-4 py-2 text-xs font-semibold text-primary-foreground sm:text-[13px]"
                  : "relative min-h-10 rounded-lg px-4 py-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground sm:text-[13px]"
              }
            >
              {focusMinutes === minutes && (
                <motion.span
                  layoutId="focus-preset-pill"
                  className="absolute inset-0 rounded-lg bg-primary shadow-sm"
                  transition={{ type: "spring", stiffness: 430, damping: 34 }}
                />
              )}
              <span className="relative z-10">{minutes} 分钟</span>
            </motion.button>
          ))}
        </div>
      </div>

      <div className="flex flex-1 items-center justify-center py-4">
        <FocusTimer
          ref={timerRef}
          focusMinutes={focusMinutes}
          breakMinutes={breakMinutes}
          onRestoreFocusMinutes={setFocusMinutes}
          onStart={onStart}
        />
      </div>

      {quote && (
        <p className="mx-auto max-w-[30rem] text-center text-xs leading-6 text-muted-foreground">
          「{quote}」
        </p>
      )}
    </section>
  );
}

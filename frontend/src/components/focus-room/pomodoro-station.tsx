"use client";

import { useRef, useState } from "react";
import { ArrowsOutSimple } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { FocusTimer, type PomodoroHandle } from "./focus-timer";

const focusPresets = [25, 45, 60];
const customExamPresets = [90, 120, 150, 180];
const MIN_FOCUS_MINUTES = 5;
const MAX_FOCUS_MINUTES = 240;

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
  const [showCustom, setShowCustom] = useState(false);
  const [customInput, setCustomInput] = useState("120");
  const [customError, setCustomError] = useState("");
  const breakMinutes = 5;
  const isCustom = !focusPresets.includes(focusMinutes);

  function selectDuration(minutes: number) {
    if (timerRef.current?.getIsRunning()) {
      setCustomError("请先暂停再切换时长");
      return;
    }
    setCustomError("");
    setFocusMinutes(minutes);
    setShowCustom(false);
    setCustomInput(String(minutes));
  }

  function handleApplyCustom() {
    if (timerRef.current?.getIsRunning()) {
      setCustomError("请先暂停再切换时长");
      return;
    }
    const raw = customInput.trim();
    const parsed = /^\d+$/.test(raw) ? Number(raw) : NaN;
    if (!Number.isInteger(parsed) || parsed < MIN_FOCUS_MINUTES || parsed > MAX_FOCUS_MINUTES) {
      setCustomError(`请输入 ${MIN_FOCUS_MINUTES}–${MAX_FOCUS_MINUTES} 分钟的整数`);
      return;
    }
    selectDuration(parsed);
  }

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

      <div className="mt-5 flex flex-col items-center gap-3">
        <div className="relative flex flex-wrap items-center justify-center rounded-xl border border-border/80 bg-foreground/[0.04] p-1">
          {focusPresets.map((minutes) => {
            const active = !isCustom && !showCustom && focusMinutes === minutes;
            return (
              <motion.button
                key={minutes}
                type="button"
                onClick={() => selectDuration(minutes)}
                whileTap={{ scale: 0.97 }}
                className={
                  active
                    ? "relative min-h-10 rounded-lg px-3.5 py-2 text-xs font-semibold text-primary-foreground sm:px-4 sm:text-[13px]"
                    : "relative min-h-10 rounded-lg px-3.5 py-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground sm:px-4 sm:text-[13px]"
                }
              >
                {active && (
                  <motion.span
                    layoutId="focus-preset-pill"
                    className="absolute inset-0 rounded-lg bg-primary shadow-sm"
                    transition={{ type: "spring", stiffness: 430, damping: 34 }}
                  />
                )}
                <span className="relative z-10">{minutes} 分钟</span>
              </motion.button>
            );
          })}
          <motion.button
            type="button"
            onClick={() => {
              if (timerRef.current?.getIsRunning()) {
                setCustomError("请先暂停再切换时长");
                setShowCustom(true);
                return;
              }
              setCustomError("");
              if (!showCustom) {
                setCustomInput(String(isCustom ? focusMinutes : 120));
              }
              setShowCustom((prev) => !prev);
            }}
            whileTap={{ scale: 0.97 }}
            className={
              isCustom || showCustom
                ? "relative min-h-10 rounded-lg px-3.5 py-2 text-xs font-semibold text-primary-foreground sm:px-4 sm:text-[13px]"
                : "relative min-h-10 rounded-lg px-3.5 py-2 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground sm:px-4 sm:text-[13px]"
            }
          >
            {(isCustom || showCustom) && (
              <motion.span
                layoutId="focus-preset-pill"
                className="absolute inset-0 rounded-lg bg-primary shadow-sm"
                transition={{ type: "spring", stiffness: 430, damping: 34 }}
              />
            )}
            <span className="relative z-10">{isCustom ? `${focusMinutes} 分钟` : "自定义"}</span>
          </motion.button>
        </div>

        {showCustom && (
          <div className="w-full max-w-sm rounded-xl border border-border/80 bg-foreground/[0.03] p-3">
            <div className="grid grid-cols-4 gap-1.5">
              {customExamPresets.map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => selectDuration(mins)}
                  className={
                    focusMinutes === mins
                      ? "min-h-8 rounded-lg border border-primary/40 bg-primary/12 px-2 text-xs font-semibold text-primary"
                      : "min-h-8 rounded-lg border border-border/70 bg-background/50 px-2 text-xs font-medium text-muted-foreground transition hover:text-foreground"
                  }
                >
                  {mins === 120 ? "120 分(2h)" : mins === 180 ? "180 分(3h)" : `${mins} 分钟`}
                </button>
              ))}
            </div>
            <div className="mt-2.5 flex items-center gap-2">
              <input
                type="number"
                min={MIN_FOCUS_MINUTES}
                max={MAX_FOCUS_MINUTES}
                value={customInput}
                onChange={(e) => {
                  setCustomInput(e.target.value);
                  if (customError) setCustomError("");
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleApplyCustom();
                  }
                }}
                placeholder="5–240 分钟（如 120）"
                aria-label="自定义专注分钟数"
                className="h-9 min-w-0 flex-1 rounded-lg border border-border bg-background/75 px-3 text-xs text-foreground outline-none focus:border-primary/60 sm:text-[13px]"
              />
              <span className="shrink-0 text-xs text-muted-foreground">分钟</span>
              <button
                type="button"
                onClick={handleApplyCustom}
                className="inline-flex h-9 shrink-0 items-center rounded-lg bg-primary px-3.5 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90"
              >
                应用
              </button>
            </div>
            {customError && <p className="mt-1.5 text-xs text-destructive">{customError}</p>}
          </div>
        )}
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

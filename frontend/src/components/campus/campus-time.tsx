"use client";

import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Bell, BellSlash } from "@phosphor-icons/react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import styles from "./campus-time.module.css";

const ALARM_KEY = "learning-space-alarm-v1";
const CLOCK_STYLE_KEY = "campus-clock-style-v1";

export type ClockStyle = "classic" | "orbital" | "minimal";

const CLOCK_STYLE_OPTIONS: { id: ClockStyle; label: string }[] = [
  { id: "classic", label: "校徽" },
  { id: "orbital", label: "星轨" },
  { id: "minimal", label: "极简" },
];

export function beijingTime(value: number) {
  const d = new Date(value + 8 * 3600000);
  return {
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
    second: d.getUTCSeconds(),
    date: `${d.getUTCMonth() + 1}月${d.getUTCDate()}日`,
    weekday: "日一二三四五六"[d.getUTCDay()],
  };
}

export function beijingPhase(hour: number): "morning" | "day" | "dusk" | "night" {
  if (hour >= 5.5 && hour < 9.5) return "morning";
  if (hour >= 9.5 && hour < 16.8) return "day";
  if (hour >= 16.8 && hour < 19.2) return "dusk";
  return "night";
}

export function phasePoem(hour: number): string {
  const p = beijingPhase(hour);
  if (p === "morning") return "晨光初照";
  if (p === "day") return "晴昼朗润";
  if (p === "dusk") return "暮色流金";
  return "华灯静夜";
}

export function nextAlarmAt(time: string, now: number) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new Error("请选择有效时间");
  const [h, m] = time.split(":").map(Number);
  const shifted = new Date(now + 8 * 3600000);
  let at = Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), shifted.getUTCDate(), h, m) - 8 * 3600000;
  if (at <= now) at += 86400000;
  return at;
}

type TimeContext = {
  now: number | null;
  alarmAt: number | null;
  soundReady: boolean;
  setAlarm: (time: string) => Promise<void>;
  cancelAlarm: () => void;
  enableSound: () => Promise<void>;
};
const CampusTime = createContext<TimeContext | null>(null);

export function CampusTimeProvider({ children }: { children: ReactNode }) {
  const [now, setNow] = useState<number | null>(null);
  const [alarmAt, setAlarmAt] = useState<number | null>(null);
  const [ringing, setRinging] = useState(false);
  const [soundReady, setSoundReady] = useState(false);
  const alarm = useRef<number | null>(null);
  const audio = useRef<AudioContext | null>(null);
  const ringTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const stopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stopSound = useCallback(() => {
    if (ringTimer.current) clearInterval(ringTimer.current);
    if (stopTimer.current) clearTimeout(stopTimer.current);
    ringTimer.current = null;
    stopTimer.current = null;
  }, []);

  const chime = useCallback(() => {
    const ctx = audio.current;
    if (!ctx || ctx.state !== "running") return;
    [659.25, 783.99, 987.77].forEach((frequency, i) => {
      const oscillator = ctx.createOscillator(),
        gain = ctx.createGain(),
        start = ctx.currentTime + i * 0.25;
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.12, start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.7);
      oscillator.connect(gain);
      gain.connect(ctx.destination);
      oscillator.start(start);
      oscillator.stop(start + 0.75);
      oscillator.onended = () => {
        oscillator.disconnect();
        gain.disconnect();
      };
    });
  }, []);

  const enableSound = useCallback(async () => {
    if (!window.AudioContext) throw new Error("浏览器不支持声音提醒，请使用新版浏览器");
    audio.current ??= new AudioContext();
    await audio.current.resume();
    if (audio.current.state !== "running") throw new Error("声音未启用，请再点击一次");
    setSoundReady(true);
  }, []);

  const cancelAlarm = useCallback(() => {
    alarm.current = null;
    setAlarmAt(null);
    setRinging(false);
    stopSound();
    try {
      localStorage.removeItem(ALARM_KEY);
    } catch {
      /* Storage may be unavailable. */
    }
  }, [stopSound]);

  const setAlarm = useCallback(
    async (time: string) => {
      const at = nextAlarmAt(time, Date.now());
      await enableSound();
      stopSound();
      setRinging(false);
      alarm.current = at;
      setAlarmAt(at);
      try {
        localStorage.setItem(ALARM_KEY, String(at));
      } catch {
        /* Active alarm still works in this tab. */
      }
    },
    [enableSound, stopSound],
  );

  useEffect(() => {
    const tick = () => {
      const current = Date.now();
      setNow(current);
      if (alarm.current !== null && current >= alarm.current) {
        alarm.current = null;
        setAlarmAt(null);
        setRinging(true);
        try {
          localStorage.removeItem(ALARM_KEY);
        } catch {
          /* No persistent storage. */
        }
        chime();
        ringTimer.current = setInterval(chime, 2600);
        stopTimer.current = setTimeout(stopSound, 45000);
      }
    };
    const initial = setTimeout(() => {
      try {
        const value = Number(localStorage.getItem(ALARM_KEY));
        if (value > Date.now() && value < Date.now() + 86400000) {
          alarm.current = value;
          setAlarmAt(value);
        } else localStorage.removeItem(ALARM_KEY);
      } catch {
        /* Local persistence is optional. */
      }
      tick();
    }, 0);
    const timer = setInterval(tick, 1000);
    const resume = () => {
      if (!document.hidden) tick();
    };
    document.addEventListener("visibilitychange", resume);
    return () => {
      clearTimeout(initial);
      clearInterval(timer);
      stopSound();
      document.removeEventListener("visibilitychange", resume);
      void audio.current?.close();
      audio.current = null;
    };
  }, [chime, stopSound]);

  return (
    <CampusTime.Provider value={{ now, alarmAt, soundReady, setAlarm, cancelAlarm, enableSound }}>
      {children}
      <Dialog
        open={ringing}
        onOpenChange={(open) => {
          if (!open) cancelAlarm();
        }}
      >
        <DialogContent>
          <DialogTitle>学习闹钟响了</DialogTitle>
          <DialogDescription>到约定的时间了。可以开始学习，或起身休息一下。</DialogDescription>
          <button className={styles.confirm} onClick={cancelAlarm}>
            停止响铃
          </button>
        </DialogContent>
      </Dialog>
    </CampusTime.Provider>
  );
}

export function useCampusTime() {
  const value = useContext(CampusTime);
  if (!value) throw new Error("CampusTimeProvider is required");
  return value;
}

function OrbitalDial({ hour, minute, second }: { hour: number; minute: number; second: number }) {
  const hFrac = ((hour % 12) + minute / 60) / 12;
  const mFrac = (minute + second / 60) / 60;
  const sFrac = second / 60;

  const rings = [
    { r: 44, frac: sFrac, strokeWidth: 2, opacity: 0.92, beadR: 3.1 },
    { r: 34, frac: mFrac, strokeWidth: 2.3, opacity: 0.68, beadR: 2.7 },
    { r: 24, frac: hFrac, strokeWidth: 2.6, opacity: 0.48, beadR: 2.4 },
  ];

  return (
    <div className={styles.orbitalFace} aria-hidden="true">
      <svg viewBox="0 0 104 104" className={styles.orbitalSvg}>
        {rings.map((ring, idx) => {
          const c = 2 * Math.PI * ring.r;
          const angle = ring.frac * Math.PI * 2 - Math.PI / 2;
          const bx = 52 + ring.r * Math.cos(angle);
          const by = 52 + ring.r * Math.sin(angle);
          return (
            <g key={idx}>
              <circle
                cx="52"
                cy="52"
                r={ring.r}
                fill="none"
                stroke="currentColor"
                strokeOpacity="0.14"
                strokeWidth="1.2"
              />
              <circle
                cx="52"
                cy="52"
                r={ring.r}
                fill="none"
                stroke="var(--clock-accent, #0585d0)"
                strokeOpacity={ring.opacity}
                strokeWidth={ring.strokeWidth}
                strokeLinecap="round"
                strokeDasharray={c}
                strokeDashoffset={c * (1 - Math.max(0.02, ring.frac))}
                transform="rotate(-90 52 52)"
                className={styles.orbitalArc}
              />
              <circle
                cx={bx}
                cy={by}
                r={ring.beadR}
                fill="var(--clock-accent, #0585d0)"
                className={styles.orbitalBead}
              />
            </g>
          );
        })}
        <circle cx="52" cy="52" r="4" fill="var(--clock-accent, #0585d0)" fillOpacity="0.9" />
      </svg>
    </div>
  );
}

export function CampusClock({ compact = false }: { compact?: boolean }) {
  const timeId = useId();
  const { now, alarmAt, soundReady, setAlarm, cancelAlarm, enableSound } = useCampusTime();
  const [time, setTime] = useState("09:00");
  const [feedback, setFeedback] = useState("");
  const [clockStyle, setClockStyle] = useState<ClockStyle>("classic");

  useEffect(() => {
    if (compact) return;
    const rafId = window.requestAnimationFrame(() => {
      try {
        const saved = localStorage.getItem(CLOCK_STYLE_KEY);
        if (saved === "classic" || saved === "orbital" || saved === "minimal") {
          setClockStyle(saved);
        }
      } catch {
        /* ignore */
      }
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [compact]);

  function changeStyle(next: ClockStyle) {
    setClockStyle(next);
    try {
      localStorage.setItem(CLOCK_STYLE_KEY, next);
    } catch {
      /* ignore */
    }
  }

  const parts = now ? beijingTime(now) : null;
  const pad = (v: number) => String(v).padStart(2, "0");
  const digital = parts ? `${pad(parts.hour)}:${pad(parts.minute)}:${pad(parts.second)}` : "--:--:--";
  const alarmText = alarmAt ? beijingTime(alarmAt) : null;
  const secProgress = parts ? (parts.second / 59) * 100 : 0;
  const poem = parts ? phasePoem(parts.hour + parts.minute / 60) : "北京时间";

  return (
    <div
      className={`${styles.clock} ${compact ? styles.compact : styles.showcase} ${
        !compact && clockStyle === "minimal" ? styles.minimalCard : ""
      }`}
      data-clock-style={compact ? "compact" : clockStyle}
    >
      {!compact && clockStyle === "classic" && (
        <div className={styles.face} aria-hidden="true">
          <span className={styles.faceGlow} />
          {Array.from({ length: 12 }, (_, i) => (
            <i
              key={i}
              className={`${styles.tick} ${i % 3 === 0 ? styles.tickMajor : ""}`}
              style={{ transform: `rotate(${i * 30}deg)` }}
            />
          ))}
          <span className={styles.faceCrestMask}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/campus/hznu-crest.jpg" alt="" className={styles.faceCrest} />
          </span>
          <span className={styles.mottoTop}>勤慎</span>
          <span className={styles.mottoBottom}>诚恕</span>
          <i
            className={styles.hour}
            style={{ transform: `rotate(${parts ? parts.hour * 30 + parts.minute / 2 : 0}deg)` }}
          />
          <i
            className={styles.minute}
            style={{ transform: `rotate(${parts ? parts.minute * 6 + parts.second / 10 : 0}deg)` }}
          />
          <i
            className={styles.second}
            style={{ transform: `rotate(${parts ? parts.second * 6 : 0}deg)` }}
          />
          <i className={styles.hub} />
        </div>
      )}

      {!compact && clockStyle === "orbital" && (
        <OrbitalDial hour={parts?.hour ?? 0} minute={parts?.minute ?? 0} second={parts?.second ?? 0} />
      )}

      <div className={styles.clockText}>
        {!compact ? (
          <div className={styles.clockTopRow}>
            <span className={styles.clockLabel}>
              <i className={styles.liveDot} aria-hidden="true" />
              杭师大校园时钟 · {poem}
            </span>
            <div className={styles.styleSwitch} role="group" aria-label="切换时钟风格">
              {CLOCK_STYLE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={clockStyle === opt.id}
                  onClick={() => changeStyle(opt.id)}
                  className={clockStyle === opt.id ? styles.styleActive : ""}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <span className={styles.clockLabel}>校园时钟</span>
        )}

        <time className={styles.digital} suppressHydrationWarning>
          {digital}
        </time>

        {!compact && clockStyle === "minimal" && (
          <div className={styles.secTrack} aria-hidden="true">
            <span className={styles.secBar} style={{ width: `${secProgress}%` }} />
          </div>
        )}

        <div className={styles.clockBottomRow}>
          {!compact && (
            <span className={styles.date}>{parts ? `${parts.date} 周${parts.weekday}` : "北京时间"}</span>
          )}
          <details className={styles.settings}>
            <summary aria-label="设置学习闹钟">
              <Bell size={14} aria-hidden="true" />
              {alarmText ? `${pad(alarmText.hour)}:${pad(alarmText.minute)} 已设` : "设置闹钟"}
            </summary>
            <div className={styles.popover}>
              <strong>学习闹钟</strong>
              <span className={styles.zone}>北京时间（UTC+8）</span>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await setAlarm(time);
                    setFeedback("已设置下次提醒，声音已启用。");
                  } catch (error) {
                    setFeedback(error instanceof Error ? error.message : "设置失败，请重试");
                  }
                }}
              >
                <label htmlFor={timeId}>提醒时间</label>
                <input id={timeId} type="time" value={time} onChange={(e) => setTime(e.target.value)} required />
                <button className={styles.confirm} type="submit">
                  设置并启用声音
                </button>
              </form>
              {alarmAt && (
                <div className={styles.alarmTools}>
                  {!soundReady && (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await enableSound();
                          setFeedback("声音已启用");
                        } catch {
                          setFeedback("请检查浏览器声音设置");
                        }
                      }}
                    >
                      开启声音
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      cancelAlarm();
                      setFeedback("闹钟已取消");
                    }}
                  >
                    <BellSlash size={14} />
                    取消闹钟
                  </button>
                </div>
              )}
              <p className={styles.feedback} role="status">
                {feedback}
              </p>
              <p className={styles.note}>
                请保持本页打开。关闭浏览器、休眠或后台限制可能导致提醒延迟；刷新后需重新开启声音。
              </p>
            </div>
          </details>
        </div>
      </div>
    </div>
  );
}

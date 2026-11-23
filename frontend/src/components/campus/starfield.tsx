"use client";

import { useEffect, useRef } from "react";

/**
 * 透明微星光叠加层：铺在星空场景实景图上方，呈现极其克制的缓慢星点明灭。
 * 尊重 prefers-reduced-motion，在低动态模式下静态渲染。
 */
export function Starfield({ overlay = false }: { overlay?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const stars = Array.from({ length: 180 }, () => ({
      x: Math.random(),
      y: Math.random() * 0.86, // 避开底部山脉轮廓区域
      depth: Math.random(),
      phase: Math.random() * Math.PI * 2,
      speed: 0.35 + Math.random() * 0.45,
    }));

    let x = 0;
    let y = 0;
    let targetX = 0;
    let targetY = 0;
    let elapsed = 0;
    let last = performance.now();
    let timer: ReturnType<typeof setTimeout>;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");

    const draw = () => {
      clearTimeout(timer);
      if (document.hidden) return;
      const now = performance.now();
      const still = motion.matches;
      if (!still) elapsed += Math.min(100, now - last) / 1000;
      last = now;
      x += ((still ? 0 : targetX) - x) * 0.06;
      y += ((still ? 0 : targetY) - y) * 0.06;

      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      ctx.clearRect(0, 0, w, h);

      const count = Math.min(stars.length, Math.max(48, Math.ceil((w * h) / 11000)));
      for (const star of stars.slice(0, count)) {
        const drift = star.depth * star.depth;
        const sx = (((star.x * w + x * 8 * drift + elapsed * 0.9 * drift) % w) + w) % w;
        const sy = (((star.y * h + y * 6 * drift) % h) + h) % h;
        const twinkle = 0.55 + 0.45 * Math.sin(elapsed * star.speed + star.phase);
        ctx.globalAlpha = (0.18 + 0.48 * star.depth) * twinkle;
        ctx.fillStyle = star.depth > 0.86 ? "#fff3cf" : "#dce8ff";
        ctx.beginPath();
        ctx.arc(sx, sy, 0.45 + drift * 0.95, 0, 2 * Math.PI);
        ctx.fill();

        if (star.depth > 0.955) {
          ctx.globalAlpha *= 0.42;
          ctx.fillRect(sx - 3.2, sy - 0.35, 6.4, 0.7);
          ctx.fillRect(sx - 0.35, sy - 3.2, 0.7, 6.4);
        }
      }
      ctx.globalAlpha = 1;
      if (!still) timer = setTimeout(draw, 55);
    };

    const resize = () => {
      const dpr = Math.min(devicePixelRatio, 1.5);
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw();
    };

    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      targetX = (event.clientX / innerWidth) * 2 - 1;
      targetY = (event.clientY / innerHeight) * 2 - 1;
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    window.addEventListener("pointermove", move, { passive: true });
    motion.addEventListener("change", draw);
    document.addEventListener("visibilitychange", draw);
    resize();

    return () => {
      observer.disconnect();
      clearTimeout(timer);
      window.removeEventListener("pointermove", move);
      motion.removeEventListener("change", draw);
      document.removeEventListener("visibilitychange", draw);
    };
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      data-learning-background={overlay ? undefined : "stars"}
      className={
        overlay
          ? "pointer-events-none absolute inset-0 size-full"
          : "starfield pointer-events-none fixed inset-0 z-0 size-full"
      }
    />
  );
}

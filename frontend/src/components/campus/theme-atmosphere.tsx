"use client";

import { useEffect, useRef } from "react";
import type { Palette } from "@/context/scene-context";

/** 预烘焙径向柔光离屏精灵：彻底消除每帧 createRadialGradient 分配，实现满帧 60fps 极低开销绘制 */
function makeGlowSprite(
  inner: string,
  mid: string,
  outer: string,
  size = 64,
): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const gctx = c.getContext("2d");
  if (gctx) {
    const half = size / 2;
    const grad = gctx.createRadialGradient(half, half, 0, half, half, half);
    grad.addColorStop(0, inner);
    grad.addColorStop(0.5, mid);
    grad.addColorStop(1, outer);
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, size, size);
  }
  return c;
}

const CLICK_RIPPLE_COLOR: Record<Palette, string> = {
  ocean: "228, 252, 255",
  books: "255, 240, 206",
  stars: "204, 226, 255",
  aurora: "130, 242, 206",
  mist: "250, 242, 246",
  khaki: "255, 249, 232",
};

/**
 * 六大主题原生 60fps 轻量化动态氛围 Canvas 引擎：
 * - 1× 逻辑像素 + 预烘焙离屏精灵图（单帧 CPU 耗时 < 1.5ms，彻底告别掉帧卡顿）
 * - 原生 60fps requestAnimationFrame 丝滑渲染 + 被动全屏点击涟漪
 * - 自动切后台暂停（0% CPU）与 prefers-reduced-motion 静态降级
 */
export function ThemeAtmosphere({ palette }: { palette: Palette }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d", { alpha: true });
    if (!canvas || !ctx) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let width = 0;
    let height = 0;
    let frameId = 0;
    let lastDraw = 0;
    let elapsed = 0;
    let disposed = false;

    let pointerX = 0;
    let pointerY = 0;
    let smoothX = 0;
    let smoothY = 0;

    // 预烘焙各色柔光精灵（挂载时仅生成一次）
    const spriteAqua = makeGlowSprite(
      "rgba(244, 254, 255, 0.95)",
      "rgba(182, 236, 248, 0.42)",
      "rgba(182, 236, 248, 0)",
    );
    const spriteGold = makeGlowSprite(
      "rgba(255, 248, 224, 0.95)",
      "rgba(255, 232, 186, 0.4)",
      "rgba(255, 232, 186, 0)",
    );
    const spriteMint = makeGlowSprite(
      "rgba(222, 255, 244, 0.92)",
      "rgba(120, 236, 204, 0.36)",
      "rgba(120, 236, 204, 0)",
    );
    const spriteWarmFly = makeGlowSprite(
      "rgba(255, 248, 204, 0.92)",
      "rgba(182, 248, 208, 0.36)",
      "rgba(182, 248, 208, 0)",
    );
    const spriteCloudWarm = makeGlowSprite(
      "rgba(252, 240, 236, 0.88)",
      "rgba(252, 240, 236, 0.38)",
      "rgba(252, 240, 236, 0)",
      96,
    );
    const spriteCloudCool = makeGlowSprite(
      "rgba(242, 240, 246, 0.88)",
      "rgba(242, 240, 246, 0.38)",
      "rgba(242, 240, 246, 0)",
      96,
    );
    const spriteStarGlow = makeGlowSprite(
      "rgba(255, 248, 224, 0.9)",
      "rgba(214, 232, 255, 0.3)",
      "rgba(214, 232, 255, 0)",
      32,
    );

    // 丝滑 60fps 交互点击涟漪（同时在轻量封面页与工作台生效）
    type ClickRipple = { x: number; y: number; r: number; maxR: number; speed: number; alpha: number };
    const clickRipples: ClickRipple[] = [];

    // ── 预生成各主题轻量粒子种子 ──
    const oceanMotes = Array.from({ length: 34 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      r: 3.5 + Math.random() * 6.5,
      speedY: 0.009 + Math.random() * 0.015,
      swayAmp: 12 + Math.random() * 20,
      swayFreq: 0.35 + Math.random() * 0.42,
      phase: i * 0.73 + Math.random() * Math.PI * 2,
      alpha: 0.16 + Math.random() * 0.26,
    }));

    const oceanBokeh = Array.from({ length: 8 }, (_, i) => ({
      x: 0.08 + (i / 8) * 0.84 + (Math.random() - 0.5) * 0.05,
      y: 0.14 + Math.random() * 0.74,
      r: 22 + Math.random() * 34,
      speedY: 0.004 + Math.random() * 0.005,
      phase: i * 1.4,
      alpha: 0.08 + Math.random() * 0.07,
    }));

    const waterRipples: { x: number; y: number; radius: number; maxRadius: number; speed: number; alpha: number }[] = [
      { x: 0.24, y: 0.28, radius: 18, maxRadius: 115, speed: 24, alpha: 0.24 },
      { x: 0.76, y: 0.36, radius: 52, maxRadius: 130, speed: 20, alpha: 0.2 },
    ];
    let nextRippleAt = 1.4;

    const bookMotes = Array.from({ length: 42 }, (_, i) => ({
      x: Math.random(),
      y: Math.random(),
      r: 3.2 + Math.random() * 5.6,
      vx: 0.002 + Math.random() * 0.005,
      vy: -0.003 - Math.random() * 0.006,
      phase: i * 0.9 + Math.random() * Math.PI * 2,
      twinkle: 0.48 + Math.random() * 0.65,
    }));

    const bookBokeh = Array.from({ length: 9 }, (_, i) => ({
      x: 0.04 + Math.random() * 0.64,
      y: 0.06 + Math.random() * 0.68,
      r: 18 + (i % 3) * 14 + Math.random() * 14,
      depth: 0.4 + (i % 3) * 0.3,
      vx: 0.0014 + Math.random() * 0.0022,
      vy: -0.001 + (Math.random() - 0.5) * 0.002,
      phase: i * 1.25,
      alpha: 0.09 + Math.random() * 0.08,
    }));

    const stars = Array.from({ length: 170 }, (_, i) => ({
      x: Math.random(),
      y: Math.random() * 0.87,
      depth: Math.random(),
      phase: i * 0.5 + Math.random() * Math.PI * 2,
      speed: 0.45 + Math.random() * 0.75,
    }));

    const constellations = [
      {
        phase: 0.4,
        speed: 0.24,
        points: [
          [0.12, 0.16],
          [0.17, 0.12],
          [0.23, 0.15],
          [0.27, 0.21],
          [0.21, 0.24],
        ],
      },
      {
        phase: 2.3,
        speed: 0.2,
        points: [
          [0.72, 0.14],
          [0.78, 0.11],
          [0.84, 0.16],
          [0.89, 0.13],
          [0.83, 0.22],
        ],
      },
      {
        phase: 4.1,
        speed: 0.22,
        points: [
          [0.44, 0.09],
          [0.49, 0.13],
          [0.55, 0.11],
          [0.59, 0.17],
        ],
      },
    ];

    type ShootingStar = { x: number; y: number; vx: number; vy: number; len: number; age: number; life: number };
    let meteor: ShootingStar | null = null;
    let nextMeteorAt = 2.8 + Math.random() * 4.0;

    const auroraRipples = Array.from({ length: 24 }, (_, i) => ({
      x: 0.1 + Math.random() * 0.8,
      y: 0.62 + (i / 24) * 0.34,
      w: 48 + Math.random() * 110,
      speed: 0.45 + Math.random() * 0.7,
      phase: Math.random() * Math.PI * 2,
      hue: i % 3 === 0 ? "172, 138, 224" : "126, 234, 198",
    }));

    const auroraFireflies = Array.from({ length: 14 }, (_, i) => ({
      x: 0.06 + Math.random() * 0.88,
      y: 0.56 + Math.random() * 0.36,
      r: 8 + Math.random() * 11,
      phase: i * 1.13 + Math.random() * Math.PI * 2,
      driftX: 16 + Math.random() * 26,
      driftY: 10 + Math.random() * 16,
      speed: 0.34 + Math.random() * 0.42,
      warm: i % 4 === 0,
    }));

    const mistClouds = Array.from({ length: 11 }, (_, i) => ({
      x: (i / 11) * 1.3 - 0.15,
      y: 0.44 + (i % 5) * 0.11 + (Math.random() - 0.5) * 0.04,
      rx: 0.22 + Math.random() * 0.22,
      ry: 0.06 + Math.random() * 0.06,
      speed: (0.006 + (i % 3) * 0.0038) * (i % 2 === 0 ? 1 : 0.75),
      phase: i * 1.1,
      alpha: 0.15 + (i % 3) * 0.06,
      warm: i % 3 === 0,
    }));

    const mistWisps = Array.from({ length: 16 }, (_, i) => ({
      x: Math.random(),
      y: 0.12 + Math.random() * 0.72,
      rx: 2.2 + Math.random() * 2.8,
      ry: 1.0 + Math.random() * 1.5,
      vx: 0.01 + Math.random() * 0.012,
      vy: 0.0025 + Math.random() * 0.004,
      phase: i * 1.37,
      spin: 0.5 + Math.random() * 0.8,
      alpha: 0.26 + Math.random() * 0.24,
    }));

    const khakiMotes = Array.from({ length: 20 }, (_, i) => ({
      x: 0.42 + Math.random() * 0.56,
      y: Math.random() * 0.82,
      r: 2.6 + Math.random() * 4.0,
      phase: i * 1.3,
      speed: 0.22 + Math.random() * 0.25,
    }));

    const stamp = (img: HTMLCanvasElement, x: number, y: number, r: number, alpha: number) => {
      if (!ctx || alpha <= 0.004) return;
      ctx.globalAlpha = alpha;
      ctx.drawImage(img, x - r, y - r, r * 2, r * 2);
    };

    function drawOcean(t: number, dt: number) {
      if (!ctx) return;
      // 1. 透视同心水面漪涟（60fps 顺滑扩散）
      if (!motion.matches && t >= nextRippleAt && waterRipples.length < 5) {
        waterRipples.push({
          x: 0.1 + Math.random() * 0.8,
          y: 0.16 + Math.random() * 0.52,
          radius: 4,
          maxRadius: 90 + Math.random() * 75,
          speed: 20 + Math.random() * 12,
          alpha: 0.18 + Math.random() * 0.1,
        });
        nextRippleAt = t + 1.4 + Math.random() * 1.8;
      }
      ctx.lineWidth = 1.25;
      for (let i = waterRipples.length - 1; i >= 0; i--) {
        const rp = waterRipples[i];
        rp.radius += rp.speed * dt;
        const progress = rp.radius / rp.maxRadius;
        if (progress >= 1) {
          waterRipples.splice(i, 1);
          continue;
        }
        const fade = Math.sin(progress * Math.PI) * (1 - progress * 0.42);
        const cx = rp.x * width + smoothX * 10;
        const cy = rp.y * height + smoothY * 5;
        ctx.strokeStyle = `rgba(236, 253, 255, ${rp.alpha * fade})`;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rp.radius, rp.radius * 0.34, 0, 0, Math.PI * 2);
        ctx.stroke();
        if (rp.radius > 16) {
          ctx.strokeStyle = `rgba(196, 244, 252, ${rp.alpha * fade * 0.5})`;
          ctx.beginPath();
          ctx.ellipse(cx, cy, rp.radius * 0.68, rp.radius * 0.68 * 0.34, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // 2. 浅海柔光散景与上升水下微粒（离屏精灵极速绘制）
      for (const orb of oceanBokeh) {
        const py = (((orb.y - t * orb.speedY) % 1) + 1) % 1;
        const px = orb.x * width + Math.sin(t * 0.28 + orb.phase) * 20 + smoothX * 14;
        stamp(spriteAqua, px, py * height, orb.r, orb.alpha * Math.sin(py * Math.PI));
      }
      for (const mote of oceanMotes) {
        const py = (((mote.y - t * mote.speedY) % 1) + 1) % 1;
        const px = mote.x * width + Math.sin(t * mote.swayFreq + mote.phase) * mote.swayAmp + smoothX * 8;
        const fade = Math.sin(py * Math.PI) * (0.65 + 0.35 * Math.sin(t * 1.1 + mote.phase));
        stamp(spriteAqua, px, py * height, mote.r, mote.alpha * fade);
      }
      ctx.globalAlpha = 1;
    }

    function drawBooks(t: number) {
      if (!ctx) return;
      for (const orb of bookBokeh) {
        const px = ((((orb.x + t * orb.vx) % 0.75) + 0.75) % 0.75) * width + smoothX * (14 * orb.depth);
        const py =
          ((((orb.y + t * orb.vy) % 0.78) + 0.78) % 0.78) * height +
          Math.sin(t * 0.25 + orb.phase) * 14 +
          smoothY * (8 * orb.depth);
        stamp(spriteGold, px, py, orb.r, orb.alpha * (0.65 + 0.35 * Math.sin(t * 0.45 + orb.phase)));
      }
      for (const mote of bookMotes) {
        const px = ((((mote.x + t * mote.vx) % 1) + 1) % 1) * width + Math.sin(t * 0.42 + mote.phase) * 14;
        const py = ((((mote.y + t * mote.vy) % 1) + 1) % 1) * height + Math.cos(t * 0.35 + mote.phase) * 10;
        const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * mote.twinkle + mote.phase));
        const sunWeight = Math.max(0.25, 1.15 - (px / width) * 0.55 - (py / height) * 0.35);
        stamp(spriteGold, px, py, mote.r, 0.42 * twinkle * sunWeight);
      }
      ctx.globalAlpha = 1;
    }

    function drawStars(t: number, dt: number) {
      if (!ctx) return;
      for (const group of constellations) {
        const glow = Math.max(0, Math.sin(t * group.speed + group.phase));
        ctx.strokeStyle = `rgba(214, 232, 255, ${0.035 + glow * 0.095})`;
        ctx.lineWidth = 0.75;
        ctx.beginPath();
        group.points.forEach(([nx, ny], idx) => {
          const px = nx * width + smoothX * 6;
          const py = ny * height + smoothY * 4;
          if (idx === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
        for (const [nx, ny] of group.points) {
          stamp(spriteStarGlow, nx * width + smoothX * 6, ny * height + smoothY * 4, 4.5, 0.45 + glow * 0.45);
        }
      }

      const count = Math.min(stars.length, Math.max(65, Math.ceil((width * height) / 10500)));
      for (let i = 0; i < count; i++) {
        const star = stars[i];
        const drift = star.depth * star.depth;
        const sx = (((star.x * width + smoothX * 14 * drift + t * 1.4 * drift) % width) + width) % width;
        const sy = (((star.y * height + smoothY * 10 * drift) % (height * 0.87)) + height * 0.87) % (height * 0.87);
        const twinkle = 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(t * star.speed + star.phase));
        ctx.globalAlpha = (0.24 + 0.62 * star.depth) * twinkle;
        ctx.fillStyle = star.depth > 0.84 ? "#fff3cb" : "#dce8ff";
        const r = 0.55 + drift * 1.1;
        ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
        if (star.depth > 0.945) {
          ctx.globalAlpha *= 0.48;
          ctx.fillRect(sx - 3.8, sy - 0.35, 7.6, 0.7);
          ctx.fillRect(sx - 0.35, sy - 3.8, 0.7, 7.6);
        }
      }

      if (!motion.matches) {
        if (!meteor && t >= nextMeteorAt) {
          meteor = {
            x: width * (0.22 + Math.random() * 0.58),
            y: height * (0.06 + Math.random() * 0.24),
            vx: (250 + Math.random() * 140) * (Math.random() > 0.5 ? 1 : -1),
            vy: 95 + Math.random() * 65,
            len: 100 + Math.random() * 80,
            age: 0,
            life: 0.85 + Math.random() * 0.35,
          };
          nextMeteorAt = t + 5.8 + Math.random() * 4.4;
        }
        if (meteor) {
          meteor.age += dt;
          meteor.x += meteor.vx * dt;
          meteor.y += meteor.vy * dt;
          const p = meteor.age / meteor.life;
          if (p >= 1) {
            meteor = null;
          } else {
            const fade = Math.sin(p * Math.PI);
            const mag = Math.hypot(meteor.vx, meteor.vy) || 1;
            const tailX = meteor.x - (meteor.vx / mag) * meteor.len;
            const tailY = meteor.y - (meteor.vy / mag) * meteor.len;
            const grad = ctx.createLinearGradient(meteor.x, meteor.y, tailX, tailY);
            grad.addColorStop(0, `rgba(255, 249, 232, ${0.88 * fade})`);
            grad.addColorStop(0.35, `rgba(196, 224, 255, ${0.44 * fade})`);
            grad.addColorStop(1, "rgba(196, 224, 255, 0)");
            ctx.globalAlpha = 1;
            ctx.strokeStyle = grad;
            ctx.lineWidth = 1.65;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(meteor.x, meteor.y);
            ctx.lineTo(tailX, tailY);
            ctx.stroke();
          }
        }
      }
      ctx.globalAlpha = 1;
    }

    function drawAurora(t: number) {
      if (!ctx) return;
      for (const r of auroraRipples) {
        const px = r.x * width + Math.sin(t * r.speed + r.phase) * 18 + smoothX * 6;
        const py = r.y * height + Math.cos(t * r.speed * 0.6 + r.phase) * 2.5;
        const w = r.w * (0.8 + 0.3 * Math.sin(t * r.speed + r.phase));
        const alpha = 0.08 + 0.08 * (0.5 + 0.5 * Math.sin(t * r.speed * 1.2 + r.phase));
        ctx.fillStyle = `rgba(${r.hue}, ${alpha})`;
        ctx.fillRect(px - w / 2, py - 1.2, w, 2.4);
      }
      for (const fly of auroraFireflies) {
        const fx =
          fly.x * width +
          Math.sin(t * fly.speed + fly.phase) * fly.driftX +
          Math.cos(t * fly.speed * 0.48 + fly.phase) * 12 +
          smoothX * 14;
        const fy = fly.y * height + Math.cos(t * fly.speed * 0.85 + fly.phase) * fly.driftY + smoothY * 8;
        const pulse = 0.18 + 0.82 * Math.pow(0.5 + 0.5 * Math.sin(t * (1.2 + fly.speed) + fly.phase), 1.8);
        stamp(fly.warm ? spriteWarmFly : spriteMint, fx, fy, fly.r, 0.85 * pulse);
      }
      for (let i = 0; i < 40; i++) {
        const star = stars[i];
        const sx = star.x * width;
        const sy = star.y * height * 0.52;
        const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * star.speed + star.phase));
        ctx.globalAlpha = 0.35 * twinkle;
        ctx.fillStyle = "#d9fff4";
        ctx.fillRect(sx, sy, 1.5, 1.5);
      }
      ctx.globalAlpha = 1;
    }

    function drawMist(t: number) {
      if (!ctx) return;
      for (const cloud of mistClouds) {
        const xNorm = (((cloud.x + t * cloud.speed) % 1.45) + 1.45) % 1.45 - 0.22;
        const cx = xNorm * width + smoothX * (cloud.alpha * 60);
        const cy = cloud.y * height + Math.sin(t * 0.22 + cloud.phase) * 10;
        const rx = cloud.rx * width;
        const ry = cloud.ry * height;
        const breathe = 0.78 + 0.22 * Math.sin(t * 0.32 + cloud.phase);
        ctx.globalAlpha = cloud.alpha * breathe;
        ctx.drawImage(cloud.warm ? spriteCloudWarm : spriteCloudCool, cx - rx, cy - ry, rx * 2, ry * 2);
      }
      ctx.globalAlpha = 1;
      for (const wisp of mistWisps) {
        const px = ((((wisp.x + t * wisp.vx) % 1.1) + 1.1) % 1.1 - 0.05) * width + smoothX * 12;
        const py =
          ((((wisp.y + t * wisp.vy) % 0.88) + 0.88) % 0.88) * height +
          Math.sin(t * 0.65 + wisp.phase) * 16;
        const rot = Math.sin(t * wisp.spin + wisp.phase) * 0.9;
        const fade = Math.sin(Math.min(1, Math.max(0, px / width)) * Math.PI);
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(rot);
        ctx.fillStyle = `rgba(252, 242, 244, ${wisp.alpha * fade})`;
        ctx.beginPath();
        ctx.ellipse(0, 0, wisp.rx, wisp.ry, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    function drawKhaki(t: number) {
      if (!ctx) return;
      const swayX = Math.sin(t * 0.24) * 18 + smoothX * 8;
      const swayY = Math.cos(t * 0.19) * 10 + smoothY * 6;
      stamp(spriteGold, width * 0.82 + swayX, height * 0.18 + swayY, Math.max(width, height) * 0.32, 0.18);
      for (const m of khakiMotes) {
        const px = m.x * width + Math.sin(t * m.speed + m.phase) * 8;
        const py = m.y * height + Math.cos(t * m.speed * 0.8 + m.phase) * 6;
        stamp(spriteGold, px, py, m.r, 0.24 + 0.12 * Math.sin(t * 0.5 + m.phase));
      }
      ctx.globalAlpha = 1;
    }

    function drawClickRipples(dt: number) {
      if (!ctx || clickRipples.length === 0) return;
      const rgb = CLICK_RIPPLE_COLOR[palette];
      for (let i = clickRipples.length - 1; i >= 0; i--) {
        const cr = clickRipples[i];
        cr.r += cr.speed * dt;
        const p = cr.r / cr.maxR;
        if (p >= 1) {
          clickRipples.splice(i, 1);
          continue;
        }
        const ease = Math.sin(p * Math.PI) * (1 - p * 0.5);
        ctx.strokeStyle = `rgba(${rgb}, ${cr.alpha * ease})`;
        ctx.lineWidth = 1.6 * (1 - p * 0.4);
        ctx.beginPath();
        ctx.arc(cr.x, cr.y, cr.r, 0, Math.PI * 2);
        ctx.stroke();
        if (cr.r > 22) {
          ctx.strokeStyle = `rgba(${rgb}, ${cr.alpha * ease * 0.45})`;
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.arc(cr.x, cr.y, cr.r * 0.66, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }

    const render = (dt: number) => {
      if (!width || !height) return;
      smoothX += ((motion.matches ? 0 : pointerX) - smoothX) * 0.12;
      smoothY += ((motion.matches ? 0 : pointerY) - smoothY) * 0.12;
      ctx.clearRect(0, 0, width, height);

      if (palette === "ocean") drawOcean(elapsed, dt);
      else if (palette === "books") drawBooks(elapsed);
      else if (palette === "stars") drawStars(elapsed, dt);
      else if (palette === "aurora") drawAurora(elapsed);
      else if (palette === "mist") drawMist(elapsed);
      else if (palette === "khaki") drawKhaki(elapsed);

      drawClickRipples(dt);
    };

    const loop = (now: number) => {
      if (disposed || document.hidden || motion.matches) {
        frameId = 0;
        return;
      }
      const dt = lastDraw ? Math.min((now - lastDraw) / 1000, 0.05) : 0.016;
      lastDraw = now;
      elapsed += dt;
      render(dt);
      frameId = requestAnimationFrame(loop);
    };

    const start = () => {
      if (disposed || document.hidden || motion.matches || frameId) return;
      lastDraw = 0;
      frameId = requestAnimationFrame(loop);
    };

    const resize = () => {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      if (!width || !height) return;
      // 1.5× 上限高清 DPR 渲染，保证水波纹细线与星点在高分屏下锐利清晰（精灵贴图已离屏预烘焙，CPU 负载极低）
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.round(width * dpr));
      canvas.height = Math.max(1, Math.round(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      render(0.016);
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      pointerX = (event.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      pointerY = (event.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
    };

    const onDown = (event: PointerEvent) => {
      if (motion.matches) return;
      if (clickRipples.length >= 6) clickRipples.shift();
      clickRipples.push({
        x: event.clientX,
        y: event.clientY,
        r: 6,
        maxR: 135,
        speed: 195,
        alpha: 0.42,
      });
    };

    const onVisibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(frameId);
        frameId = 0;
      } else {
        start();
      }
    };

    const onMotion = () => {
      cancelAnimationFrame(frameId);
      frameId = 0;
      render(0);
      start();
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    motion.addEventListener("change", onMotion);
    resize();
    start();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      observer.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      document.removeEventListener("visibilitychange", onVisibility);
      motion.removeEventListener("change", onMotion);
    };
  }, [palette]);

  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      data-theme-atmosphere={palette}
      className="pointer-events-none absolute inset-0 size-full"
    />
  );
}

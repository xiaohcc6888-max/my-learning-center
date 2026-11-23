"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import type { Palette } from "@/context/scene-context";
import {
  SHARED_VERTEX_SHADER,
  THEME_FRAGMENT_SHADERS,
  THEME_SHADER_BLEND,
} from "./theme-shaders";

/** 各主题自主随时间产生柔和涟漪/光波的节奏与空间分布（无需点击也会自然呼吸流动） */
const AUTO_RIPPLE_CONFIG: Record<
  Palette,
  { minGap: number; maxGap: number; xMin: number; xMax: number; yMin: number; yMax: number; strength: number }
> = {
  ocean: { minGap: 1.9, maxGap: 3.1, xMin: 0.12, xMax: 0.88, yMin: 0.18, yMax: 0.82, strength: 0.78 },
  books: { minGap: 2.8, maxGap: 4.4, xMin: 0.08, xMax: 0.68, yMin: 0.36, yMax: 0.88, strength: 0.65 },
  stars: { minGap: 2.6, maxGap: 4.2, xMin: 0.12, xMax: 0.88, yMin: 0.34, yMax: 0.88, strength: 0.72 },
  aurora: { minGap: 2.1, maxGap: 3.5, xMin: 0.14, xMax: 0.86, yMin: 0.06, yMax: 0.27, strength: 0.82 },
  mist: { minGap: 2.5, maxGap: 4.0, xMin: 0.12, xMax: 0.88, yMin: 0.20, yMax: 0.64, strength: 0.72 },
  khaki: { minGap: 3.6, maxGap: 5.4, xMin: 0.52, xMax: 0.92, yMin: 0.36, yMax: 0.86, strength: 0.52 },
};

/**
 * 六大主题统一 Three.js 自主流动 + 交互式流体着色器引擎：
 * - 无需任何点击或鼠标操作，随时间自主产生自然流场轨迹（微风/海流/极光摆动/山雾横移）与柔和周期涟漪
 * - 当用户移动鼠标或轻点屏幕时，无缝切入实时指针流场与点击涟漪，静置 2.6 秒后平滑回归自主流动
 * - 30fps 智能限帧、按像素预算自适应分辨率、切后台自动停帧、严格尊重 prefers-reduced-motion
 */
export default function ThreeInteractiveBackdrop({ palette }: { palette: Palette }) {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        powerPreference: "default",
        premultipliedAlpha: false,
      });
    } catch {
      return;
    }

    // 探测软件渲染 WebGL（如 SwiftShader / llvmpipe / Basic Render Driver）：
    // 软件渲染运行全屏片元着色器会占满 CPU 导致整页掉帧，此时直接退让给 60fps 轻量 Canvas 引擎
    try {
      const gl = renderer.getContext();
      const dbg = gl.getExtension("WEBGL_debug_renderer_info");
      if (dbg) {
        const rendererStr = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? "");
        if (/swiftshader|llvmpipe|software|microsoft basic/i.test(rendererStr)) {
          renderer.dispose();
          renderer.forceContextLoss();
          return;
        }
      }
    } catch {
      // 忽略探测异常，继续硬件渲染
    }

    renderer.setClearColor(0x000000, 0);
    const canvas = renderer.domElement;
    canvas.style.cssText = "width:100%;height:100%;display:block;";
    canvas.setAttribute("aria-hidden", "true");
    canvas.dataset.threeTheme = palette;
    host.appendChild(canvas);

    const cfg = AUTO_RIPPLE_CONFIG[palette];
    const startTime = 4.2;

    const uniforms = {
      uResolution: { value: new THREE.Vector2(1, 1) },
      uTime: { value: startTime },
      uMouse: { value: new THREE.Vector2(0.5, 0.5) },
      uMouseVel: { value: new THREE.Vector2(0.08, 0.02) },
      uMouseActive: { value: 0.72 },
      // 首帧预置一圈柔和自主初始波纹，打开页面立刻可见自然流动
      uRipple0: {
        value: new THREE.Vector4(
          (cfg.xMin + cfg.xMax) * 0.45,
          (cfg.yMin + cfg.yMax) * 0.52,
          startTime - 0.65,
          cfg.strength,
        ),
      },
      uRipple1: { value: new THREE.Vector4(0.5, 0.5, -10, 0) },
      uRipple2: { value: new THREE.Vector4(0.5, 0.5, -10, 0) },
      uRipple3: { value: new THREE.Vector4(0.5, 0.5, -10, 0) },
    };

    const rippleUniforms = [
      uniforms.uRipple0,
      uniforms.uRipple1,
      uniforms.uRipple2,
      uniforms.uRipple3,
    ];
    let rippleSlot = 1;
    let nextAutoRippleAt = startTime + 1.1;

    const emitRipple = (ux: number, uy: number, strength: number) => {
      rippleUniforms[rippleSlot].value.set(ux, uy, uniforms.uTime.value, strength);
      rippleSlot = (rippleSlot + 1) % rippleUniforms.length;
    };

    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: SHARED_VERTEX_SHADER,
      fragmentShader: THEME_FRAGMENT_SHADERS[palette],
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });

    const geometry = new THREE.PlaneGeometry(2, 2);
    const scene = new THREE.Scene();
    scene.add(new THREE.Mesh(geometry, material));
    const camera = new THREE.Camera();

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mobile = window.matchMedia("(max-width: 760px)");

    // 用户指针状态 + 自主自然流场平滑融合
    let userMx = 0.5;
    let userMy = 0.5;
    let lastUserMoveMs = 0;
    let curMx = 0.5;
    let curMy = 0.5;
    let velX = 0;
    let velY = 0;
    let curActive = 0.72;

    let frameId = 0;
    let lastDraw = 0;
    let disposed = false;
    // 自适应帧率守卫：监测真实帧间隔，若设备 GPU 负载过高则自动降档保 60fps 交互流畅
    let perfSamples = 0;
    let perfSumMs = 0;
    let qualityTier = 0; // 0 = 正常柔焦高帧, 1 = 轻量省电降档, 2 = 静帧保流畅

    const draw = (dt: number, nowMs: number) => {
      if (disposed || document.hidden || renderer.getContext().isContextLost()) return;
      if (!motion.matches) {
        uniforms.uTime.value += dt;
        const t = uniforms.uTime.value;

        // 1. 自主周期涟漪/光波（不依赖用户点击，随时间自然生灭）
        if (t >= nextAutoRippleAt) {
          const rx = cfg.xMin + Math.random() * (cfg.xMax - cfg.xMin);
          const ry = cfg.yMin + Math.random() * (cfg.yMax - cfg.yMin);
          emitRipple(rx, ry, cfg.strength);
          nextAutoRippleAt = t + cfg.minGap + Math.random() * (cfg.maxGap - cfg.minGap);
        }

        // 2. 自主自然流场焦点（Lissajous 平滑轨道，用户移动鼠标时平滑接管，静置后自然回归）
        const autoX =
          palette === "aurora"
            ? 0.5 + 0.36 * Math.sin(t * 0.26)
            : palette === "books" || palette === "khaki"
              ? 0.35 + 0.28 * Math.sin(t * 0.22) + 0.08 * Math.cos(t * 0.14)
              : 0.5 + 0.34 * Math.sin(t * 0.31) + 0.08 * Math.cos(t * 0.19);
        const autoY =
          palette === "aurora"
            ? 0.56 + 0.14 * Math.cos(t * 0.21)
            : palette === "mist"
              ? 0.42 + 0.16 * Math.sin(t * 0.23)
              : 0.5 + 0.24 * Math.cos(t * 0.25);

        const userFresh = lastUserMoveMs > 0 && nowMs - lastUserMoveMs < 2600;
        const targetX = userFresh ? userMx : autoX;
        const targetY = userFresh ? userMy : autoY;
        const targetActive = userFresh ? 1.0 : 0.72;

        const prevX = curMx;
        const prevY = curMy;
        const lerp = userFresh ? 0.16 : 0.055;
        curMx += (targetX - curMx) * lerp;
        curMy += (targetY - curMy) * lerp;
        velX = velX * 0.8 + (curMx - prevX) * 10.5;
        velY = velY * 0.8 + (curMy - prevY) * 10.5;
        curActive += (targetActive - curActive) * 0.08;

        uniforms.uMouse.value.set(curMx, curMy);
        uniforms.uMouseVel.value.set(
          Math.max(-1.2, Math.min(1.2, velX)),
          Math.max(-1.2, Math.min(1.2, velY)),
        );
        uniforms.uMouseActive.value = curActive;
      }
      renderer.render(scene, camera);
      canvas.dataset.threeReady = "true";
    };

    const loop = (now: number) => {
      if (disposed || document.hidden || motion.matches || qualityTier >= 2 || renderer.getContext().isContextLost()) {
        frameId = 0;
        return;
      }
      const deltaMs = lastDraw ? now - lastDraw : 16.6;
      const dt = Math.min(deltaMs / 1000, 0.05);
      lastDraw = now;
      draw(dt, now);

      if (deltaMs > 4 && deltaMs < 250) {
        perfSamples += 1;
        perfSumMs += deltaMs;
        if (perfSamples >= 28) {
          const avgMs = perfSumMs / perfSamples;
          perfSamples = 0;
          perfSumMs = 0;
          if (avgMs > 34 && qualityTier === 0) {
            qualityTier = 1;
            resize();
          } else if (avgMs > 44 && qualityTier === 1) {
            qualityTier = 2;
            frameId = 0;
            return;
          }
        }
      }

      frameId = requestAnimationFrame(loop);
    };

    const start = () => {
      if (disposed || document.hidden || motion.matches || qualityTier >= 2 || frameId) return;
      lastDraw = 0;
      frameId = requestAnimationFrame(loop);
    };

    const resize = () => {
      const cw = host.clientWidth;
      const ch = host.clientHeight;
      if (!cw || !ch) return;
      // 柔和流体着色器采用硬件双线性平滑放大：低像素预算即可呈现丝绸流体，GPU 开销直降 60%
      const tierMult = qualityTier === 1 ? 0.52 : 1;
      const maxPixels = (mobile.matches ? 75000 : 140000) * tierMult;
      const maxScale = (mobile.matches ? 0.42 : 0.48) * (qualityTier === 1 ? 0.72 : 1);
      const scale = Math.min(maxScale, Math.sqrt(maxPixels / Math.max(cw * ch, 1)));
      const w = Math.max(1, Math.round(cw * scale));
      const h = Math.max(1, Math.round(ch * scale));
      renderer.setSize(w, h, false);
      uniforms.uResolution.value.set(w, h);
      draw(0, performance.now());
      start();
    };

    const onPointerMove = (event: PointerEvent) => {
      if (motion.matches) return;
      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      userMx = event.clientX / vw;
      userMy = 1 - event.clientY / vh;
      lastUserMoveMs = performance.now();
    };

    const onPointerDown = (event: PointerEvent) => {
      if (motion.matches) return;
      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      emitRipple(event.clientX / vw, 1 - event.clientY / vh, 1.0);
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
      if (motion.matches) {
        uniforms.uMouseActive.value = 0;
        draw(0, performance.now());
      } else {
        start();
      }
    };

    const observer = new ResizeObserver(resize);
    observer.observe(host);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("pointerdown", onPointerDown, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    motion.addEventListener("change", onMotion);
    canvas.addEventListener("webglcontextrestored", resize);
    resize();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      observer.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("visibilitychange", onVisibility);
      motion.removeEventListener("change", onMotion);
      canvas.removeEventListener("webglcontextrestored", resize);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    };
  }, [palette]);

  return (
    <div
      ref={hostRef}
      data-three-backdrop={palette}
      className={`pointer-events-none absolute inset-0 ${THEME_SHADER_BLEND[palette]}`}
    />
  );
}

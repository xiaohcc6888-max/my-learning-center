"use client";

import dynamic from "next/dynamic";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useScene } from "@/context/scene-context";
import { getThemeScene } from "@/lib/theme-scenes";
import { AtlasBackdrop } from "./atlas-backdrop";
import { ThemeAtmosphere } from "./theme-atmosphere";

const ThreeInteractiveBackdrop = dynamic(() => import("./three-interactive-backdrop"), {
  ssr: false,
});

/**
 * 六大主题「高清实景 + Three.js 交互式流体着色器 + 氛围粒子层」三层融合背景：
 * 1. 实景底图：原创 16:9 场景艺术画（与 PaletteSwitch 预览封面 1:1 严格一致）
 * 2. Three.js 交互流体层：六大主题均由 Three.js GLSL 实时渲染流动质感，并响应鼠标流场与点击涟漪——
 *    · 海洋蓝：流动浅海焦散网 + 鼠标推水折射尾迹 + 点击水滴涟漪
 *    · 午后图册：暖阳纱帘流动光波 + 鼠标暖光晕 + 点击琥珀光环
 *    · 星空：域扭曲深空星云流体 + 鼠标引力光场 + 点击星芒脉冲
 *    · 极光湖岸：丝绸极光幕布 + 鼠标牵引极光摆动 + 湖面实时倒影涟漪
 *    · 暮山流雾：域扭曲水墨山谷流云 + 鼠标拂雾拨云 + 点击水墨雾波
 *    · 卡其色：丝绒漫射纸面光流 + 鼠标轻柔暖光 + 点击微息纸纹
 * 3. 轻量化 30fps Canvas 氛围层：流星、星座微线、湖畔萤火、书桌尘光、山风微羽
 */
export function LearningBackdrop({ lightweight = false }: { lightweight?: boolean }) {
  const { palette } = useScene();
  const scene = getThemeScene(palette);
  const reduceMotion = useReducedMotion();

  return (
    <div
      aria-hidden="true"
      data-learning-background={palette}
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
      style={{ background: scene.fallbackGradient, contain: "strict", transform: "translateZ(0)" }}
    >
      <AnimatePresence mode="sync" initial={false}>
        <motion.div
          key={palette}
          initial={reduceMotion ? { opacity: 1 } : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduceMotion ? 0.01 : 0.55, ease: "easeOut" }}
          className="absolute inset-0 overflow-hidden"
        >
          {/* 1. 实景主视觉底图 */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={scene.image}
            alt=""
            decoding="async"
            fetchPriority="high"
            style={{ objectPosition: scene.objectPosition ?? "center center" }}
            className={`theme-scene-photo theme-scene-photo--${palette} absolute inset-0 size-full object-cover`}
          />

          {/* 1.5 午后图册专属：3D 翻页科学版画动态（封面轻量模式下跳过，避免与 3D 行政楼双 iframe 争抢渲染资源） */}
          {!lightweight && palette === "books" && (
            <div className="pointer-events-none absolute inset-0 opacity-[0.46] mix-blend-multiply">
              <AtlasBackdrop />
            </div>
          )}

          {/* 2. 全六套主题统一 Three.js 交互流体着色器（封面轻量模式下跳过，让 3D 行政楼独享满帧 GPU） */}
          {!lightweight && <ThreeInteractiveBackdrop palette={palette} />}

          {/* 3. 六主题专属 60fps 精致氛围画布（预烘焙柔光贴图，极低开销） */}
          <ThemeAtmosphere palette={palette} />

          {/* 4. 轻量 CSS 氛围柔光层 */}
          {palette === "ocean" && <div className="theme-fx-ocean absolute inset-0" />}
          {palette === "books" && <div className="theme-fx-books absolute inset-0" />}
          {palette === "stars" && <div className="theme-fx-stars absolute inset-0" />}
          {palette === "aurora" && <div className="theme-fx-aurora absolute inset-0" />}
          {palette === "mist" && <div className="theme-fx-mist absolute inset-0" />}
          {palette === "khaki" && <div className="theme-fx-khaki absolute inset-0" />}

          {/* 5. 前景可读性护眼柔光层 */}
          <div className={`theme-scrim theme-scrim--${palette} absolute inset-0`} />
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

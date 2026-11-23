"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import {
  SCENE_COPY,
  DEFAULT_SCENE,
  SCENE_STORAGE_KEY,
  asSceneType,
  getSceneCopy,
  type SceneCopy,
  type SceneType,
} from "@/lib/scene-meta";

// 把纯数据 / 纯函数 / 类型一起 re-export，让既有客户端文件里
// `import { useSceneCopy, type SceneType, getSceneCopy } from "@/context/scene-context"`
// 的导入路径不用改，保持单点共享。
export type { SceneType, SceneCopy };
export { SCENE_COPY, DEFAULT_SCENE, SCENE_STORAGE_KEY, asSceneType, getSceneCopy };

export const palettes = ["ocean", "books", "stars", "aurora", "mist", "khaki"] as const;
export type Palette = typeof palettes[number];

export function readPalette(value: string | null): Palette {
  if (value === "rain-cabin" || value === "balloons") return "aurora";
  return palettes.find((palette) => palette === value) ?? "ocean";
}

interface SceneContextValue {
  scene: SceneType;
  setScene: (scene: SceneType) => void;
  /** 当前场景的所有 UI 文案（标题 / slogan / 按钮 / toast 等，直接按语义字段读） */
  copy: SceneCopy;
  palette: Palette;
  setPalette: (palette: Palette) => void;
}

const SceneContext = createContext<SceneContextValue | undefined>(undefined);

const STORAGE_KEY = SCENE_STORAGE_KEY;

/** 把场景同步到 html[data-scene]，让 CSS 变量选择器生效 */
function applySceneToDOM(scene: SceneType) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (root.dataset.scene !== scene) {
    root.dataset.scene = scene;
  }
}

export function SceneProvider({ children }: { children: ReactNode }) {
  const [scene, setSceneState] = useState<SceneType>(DEFAULT_SCENE);
  const [palette, setPaletteState] = useState<Palette>("ocean");

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const raw = localStorage.getItem("learning-space-palette-v2");
        const saved = readPalette(raw);
        if (raw && raw !== saved) localStorage.setItem("learning-space-palette-v2", saved);
        setPaletteState(saved); document.documentElement.dataset.palette = saved;
      } catch { document.documentElement.dataset.palette = "ocean"; }
      applySceneToDOM(DEFAULT_SCENE);
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const setScene: SceneContextValue["setScene"] = (value) => {
    const next = asSceneType(value);
    setSceneState(next);
    applySceneToDOM(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, next);
    }
  };

  const setPalette: SceneContextValue["setPalette"] = (value) => {
    const next = value;
    setPaletteState(next); document.documentElement.dataset.palette = next;
    setSceneState(DEFAULT_SCENE);
    applySceneToDOM(DEFAULT_SCENE);
    try { localStorage.setItem("learning-space-palette-v2", next); } catch { /* Optional persistence. */ }
  };
  const copy = useMemo<SceneCopy>(() => palette === "khaki" && scene === "cloud"
    ? { ...SCENE_COPY.cloud, labelShort: "卡其", labelLong: "卡其", roomTitle: "卡其自习室", roomSlogan: "在安静的卡其底色上，按自己的节奏推进学习。" }
    : SCENE_COPY[scene], [scene, palette]);

  return (
    <SceneContext.Provider value={{ scene, setScene, copy, palette, setPalette }}>
      {children}
    </SceneContext.Provider>
  );
}

export function useScene() {
  const ctx = useContext(SceneContext);
  if (!ctx) {
    throw new Error("useScene must be used within a SceneProvider");
  }
  return ctx;
}

/**
 * 直接拿当前场景的文案配置。
 * 用法：
 *   const { roomTitle, roomSlogan } = useSceneCopy();
 *   <h1>{roomTitle}</h1>
 */
export function useSceneCopy(): SceneCopy {
  return useScene().copy;
}

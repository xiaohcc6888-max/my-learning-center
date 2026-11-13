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

interface SceneContextValue {
  scene: SceneType;
  setScene: (scene: SceneType) => void;
  /** 当前场景的所有 UI 文案（标题 / slogan / 按钮 / toast 等，直接按语义字段读） */
  copy: SceneCopy;
  palette: "blue" | "khaki" | "ocean";
  setPalette: (palette: "blue" | "khaki" | "ocean") => void;
  backgroundPaused: boolean;
  setBackgroundPaused: (value: boolean) => void;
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
  const [palette, setPaletteState] = useState<"blue" | "khaki" | "ocean">("ocean");
  const [backgroundPaused, setBackgroundPaused] = useState(false);

  // 默认淡蓝色，卡其配色单独保存；保留原有场景切换接口。
  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        const raw = localStorage.getItem("learning-space-palette-v2");
        const saved = raw === "khaki" || raw === "blue" ? raw : "ocean";
        setPaletteState(saved); document.documentElement.dataset.palette = saved;
      } catch { document.documentElement.dataset.palette = "blue"; }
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
    const next = value === "khaki" || value === "blue" ? value : "ocean";
    setPaletteState(next); document.documentElement.dataset.palette = next;
    setScene(DEFAULT_SCENE);
    try { localStorage.setItem("learning-space-palette-v2", next); } catch { /* Optional persistence. */ }
  };
  const copy = useMemo<SceneCopy>(() => palette === "khaki" && scene === "cloud"
    ? { ...SCENE_COPY.cloud, labelShort: "卡其", labelLong: "卡其", roomTitle: "卡其自习室", roomSlogan: "在安静的卡其底色上，按自己的节奏推进学习。" }
    : SCENE_COPY[scene], [scene, palette]);

  return (
    <SceneContext.Provider value={{ scene, setScene, copy, palette, setPalette, backgroundPaused, setBackgroundPaused }}>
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

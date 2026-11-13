"use client";
import { useScene } from "@/context/scene-context";
export function PaletteSwitch() {
  const { palette, setPalette, backgroundPaused, setBackgroundPaused } = useScene();
  return <select aria-label="页面背景" value={palette === "ocean" && backgroundPaused ? "ocean-still" : palette} onChange={(event) => { const value = event.target.value; setPalette(value === "khaki" || value === "blue" ? value : "ocean"); setBackgroundPaused(value === "ocean-still"); }} className="min-h-9 max-w-24 cursor-pointer rounded-md border border-border bg-background px-2 text-xs text-foreground focus-visible:outline-2 focus-visible:outline-primary">
    <option value="ocean">海洋蓝</option><option value="ocean-still">静态海洋</option><option value="blue">淡蓝色</option><option value="khaki">卡其色</option>
  </select>;
}

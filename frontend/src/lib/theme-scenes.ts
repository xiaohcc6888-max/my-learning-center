import type { Palette } from "@/context/scene-context";

export interface ThemeSceneMeta {
  value: Palette;
  label: string;
  hint: string;
  tone: "light" | "dark";
  image: string;
  thumb: string;
  swatches: [string, string];
  fallbackGradient: string;
  objectPosition?: string;
}

export const THEME_SCENES: readonly ThemeSceneMeta[] = [
  {
    value: "ocean",
    label: "海洋蓝",
    hint: "浅海浮光",
    tone: "light",
    image: "/themes/ocean.jpg",
    thumb: "/themes/ocean-thumb.jpg",
    swatches: ["#0f6896", "#87c9db"],
    fallbackGradient: "linear-gradient(180deg, #d8eef5 0%, #86bfd1 58%, #21667c 100%)",
    objectPosition: "center 35%",
  },
  {
    value: "books",
    label: "午后图册",
    hint: "晴窗书页",
    tone: "light",
    image: "/themes/books.jpg",
    thumb: "/themes/books-thumb.jpg",
    swatches: ["#8c533c", "#e4cfb6"],
    fallbackGradient: "linear-gradient(145deg, #efe4d3 0%, #dec7ab 54%, #bfa080 100%)",
    objectPosition: "left center",
  },
  {
    value: "stars",
    label: "星空",
    hint: "静谧星野",
    tone: "dark",
    image: "/themes/stars.jpg",
    thumb: "/themes/stars-thumb.jpg",
    swatches: ["#dce997", "#182746"],
    fallbackGradient: "linear-gradient(180deg, #091022 0%, #13203d 68%, #070c18 100%)",
    objectPosition: "center bottom",
  },
  {
    value: "aurora",
    label: "极光湖岸",
    hint: "湖畔极光",
    tone: "dark",
    image: "/themes/aurora.jpg",
    thumb: "/themes/aurora-thumb.jpg",
    swatches: ["#7fe0c2", "#143742"],
    fallbackGradient: "linear-gradient(180deg, #0b1c26 0%, #163d46 52%, #081820 100%)",
    objectPosition: "center 42%",
  },
  {
    value: "mist",
    label: "暮山流雾",
    hint: "远山暮霭",
    tone: "light",
    image: "/themes/mist.jpg",
    thumb: "/themes/mist-thumb.jpg",
    swatches: ["#7d4e63", "#cfc3cc"],
    fallbackGradient: "linear-gradient(180deg, #aab6c8 0%, #e4d7d4 54%, #95939f 100%)",
    objectPosition: "center 60%",
  },
  {
    value: "khaki",
    label: "卡其色",
    hint: "暖纸素笺",
    tone: "light",
    image: "/themes/khaki.jpg",
    thumb: "/themes/khaki-thumb.jpg",
    swatches: ["#7b5826", "#e5dac5"],
    fallbackGradient: "linear-gradient(145deg, #f3ede0 0%, #e4d8c0 55%, #cfc0a4 100%)",
    objectPosition: "center center",
  },
] as const;

export function getThemeScene(palette: Palette): ThemeSceneMeta {
  return THEME_SCENES.find((item) => item.value === palette) ?? THEME_SCENES[0];
}

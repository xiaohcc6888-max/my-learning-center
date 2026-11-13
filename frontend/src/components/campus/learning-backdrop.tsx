"use client";
import dynamic from "next/dynamic";
import { useScene } from "@/context/scene-context";
import { useCampusTime, beijingTime } from "./campus-time";
const OceanSurface = dynamic(() => import("./ocean-surface"), { ssr: false });

export function LearningBackdrop() {
  const { palette, backgroundPaused } = useScene();
  const { now } = useCampusTime();
  const t = now ? beijingTime(now) : null;
  if (palette !== "ocean") return null;
  return <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true" data-learning-background="ocean">
    <OceanSurface paused={backgroundPaused} hour={t ? t.hour + t.minute / 60 : 12} />
    <div className="absolute inset-0 bg-[#e9f4fc]/20" />
  </div>;
}

"use client";

import { useEffect, useRef } from "react";

export function AtlasBackdrop() {
  const frame = useRef<HTMLIFrameElement>(null);
  useEffect(() => {
    let edge = "";
    function track(event: PointerEvent) {
      if (event.pointerType === "touch" && event.type !== "pointerdown") return;
      const margin = Math.max(26, Math.min(innerWidth * .065, 90));
      const next = event.clientX < margin ? "left" : event.clientX > innerWidth - margin ? "right" : "";
      if (next === edge && event.type !== "pointerdown") return;
      edge = next;
      frame.current?.contentWindow?.postMessage({ type: "atlas-edge", edge }, location.origin);
    }
    function leave() {
      edge = "";
      frame.current?.contentWindow?.postMessage({ type: "atlas-edge", edge }, location.origin);
    }
    window.addEventListener("pointermove", track, { passive: true });
    window.addEventListener("pointerdown", track, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      window.removeEventListener("pointermove", track);
      window.removeEventListener("pointerdown", track);
      document.documentElement.removeEventListener("pointerleave", leave);
    };
  }, []);
  return <div aria-hidden="true" data-atlas-layer="books"
    className="atlas-light pointer-events-none absolute inset-0 overflow-hidden">
    <iframe ref={frame} tabIndex={-1} title="图册纸面背景" src="/study-atlas/index.html"
      className="absolute inset-0 size-full border-0" />
  </div>;
}

"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { mistShader } from "./mist-shader";

import { auroraShader } from "./aurora-shader";

export default function Landscape({ scene: kind }: { scene: "aurora" | "mist" }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ powerPreference: "low-power" });
    } catch {
      return;
    }
    const canvas = renderer.domElement;
    canvas.style.cssText = "width:100%;height:100%;display:block";
    element.appendChild(canvas);
    const uniforms = {
      iResolution: { value: new THREE.Vector2() },
      iTime: { value: 5 },
      zoom: { value: 1.08 },
      blurFactor: { value: 0.57 },
      baseColor: { value: new THREE.Vector3(.94,.89,.91) },
      lowlightColor: { value: new THREE.Vector3(.46,.55,.71) },
      midtoneColor: { value: new THREE.Vector3(.72,.78,.87) },
      highlightColor: { value: new THREE.Vector3(1.,.88,.8) },
    };
    const material = new THREE.ShaderMaterial({
      uniforms, fragmentShader: kind === "aurora" ? auroraShader : mistShader,
      vertexShader: "void main() { gl_Position = vec4(position.xy, 0., 1.); }",
    });
    const geometry = new THREE.PlaneGeometry(2, 2);
    const scene = new THREE.Scene();
    scene.add(new THREE.Mesh(geometry, material));
    const camera = new THREE.Camera();
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const smooth = kind === "aurora";
    const frameInterval = smooth ? 1000 / 30 : 80;
    let frame = 0;
    let lastTick = 0;
    let lastTime = performance.now();
    let disposed = false;
    function draw(now = performance.now()) {
      if (disposed || document.hidden || renderer.getContext().isContextLost()) return;
      if (!motion.matches) uniforms.iTime.value += Math.min(now - lastTime, 120) * .00065;
      lastTime = now;
      renderer.render(scene, camera);
    }
    function loop(now: number) {
      frame = requestAnimationFrame(loop);
      if (disposed || document.hidden || renderer.getContext().isContextLost()) {
        cancelAnimationFrame(frame);
        frame = 0;
        return;
      }
      if (now - lastTick < frameInterval) return;
      lastTick = now;
      draw(now);
    }
    function sync() {
      cancelAnimationFrame(frame);
      frame = 0;
      lastTick = 0;
      lastTime = performance.now();
      if (!motion.matches && !document.hidden) frame = requestAnimationFrame(loop);
      else draw(performance.now());
    }
    function resize() {
      const { clientWidth, clientHeight } = canvas;
      const scale = smooth
        ? Math.min(.58, Math.sqrt(115000 / Math.max(clientWidth * clientHeight, 1)))
        : Math.min(.7, 760 / Math.max(clientWidth, clientHeight, 1));
      renderer.setSize(Math.max(1, Math.round(clientWidth * scale)), Math.max(1, Math.round(clientHeight * scale)), false);
      uniforms.iResolution.value.set(canvas.width, canvas.height);
      draw(performance.now());
      sync();
    }
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    resize();
    document.addEventListener("visibilitychange", sync);
    motion.addEventListener("change", sync);
    canvas.addEventListener("webglcontextrestored", resize);
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", sync);
      motion.removeEventListener("change", sync);
      canvas.removeEventListener("webglcontextrestored", resize);
      observer.disconnect();
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    };
  }, [kind]);
  return <div ref={host} className="absolute inset-0" />;
}

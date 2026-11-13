"use client";

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Water } from "three/examples/jsm/objects/Water.js";

// Based on the official Three.js Water material; assets are served locally.
export default function OceanSurface({ paused, hour }: { paused: boolean; hour: number }) {
  const host = useRef<HTMLDivElement>(null), pauseRef = useRef(paused), hourRef = useRef(hour);
  const [failed, setFailed] = useState(false);
  useEffect(() => { pauseRef.current = paused; }, [paused]);
  useEffect(() => { hourRef.current = hour; }, [hour]);
  useEffect(() => {
    const node = host.current;
    if (!node) return;
    let renderer: THREE.WebGLRenderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false }); }
    catch { const timer = setTimeout(() => setFailed(true), 0); return () => clearTimeout(timer); }
    const mobile = window.matchMedia("(max-width:760px)").matches;
    renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.25 : 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.domElement.setAttribute("aria-label", "缓慢起伏的淡蓝色海面");
    node.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const sky = new THREE.Color("#e8f2fa");
    scene.background = sky;
    const camera = new THREE.PerspectiveCamera(45, 1, .1, 5000);
    camera.position.set(0, 12, 45); camera.lookAt(0, 1, -45);
    let alive = true, textureReady = false;
    const normals = new THREE.TextureLoader().load("/campus/waternormals.jpg", (texture) => { texture.wrapS = texture.wrapT = THREE.RepeatWrapping; textureReady = true; }, undefined, () => { if (alive) setFailed(true); });
    const geometry = new THREE.PlaneGeometry(3000, 3000);
    const sea = new Water(geometry, { textureWidth: mobile ? 128 : 256, textureHeight: mobile ? 128 : 256, waterNormals: normals, sunDirection: new THREE.Vector3(-.25, .5, -.6).normalize(), sunColor: 0xf0f8ff, waterColor: 0x79b1ca, distortionScale: .7 });
    const material = sea.material;
    material.uniforms.size.value = 3.5;
    sea.rotation.x = -Math.PI / 2; scene.add(sea);
    const resize = () => { const { width, height } = node.getBoundingClientRect(); if (!width || !height) return; camera.aspect = width / height; camera.updateProjectionMatrix(); renderer.setSize(width, height); };
    const observer = new ResizeObserver(resize); observer.observe(node); resize();
    const reduce = window.matchMedia("(prefers-reduced-motion:reduce)");
    let frame = 0, previous = 0, elapsed = 0;
    const draw = (time: number) => {
      frame = requestAnimationFrame(draw);
      if (time - previous < (mobile ? 50 : 33)) return;
      const delta = Math.min((time - previous) / 1000, .1); previous = time;
      if (document.hidden) return;
      if (!pauseRef.current && !reduce.matches) elapsed += delta;
      material.uniforms.time.value = elapsed * .28;
      const h = hourRef.current, dusk = h >= 17 && h < 20, night = h >= 20 || h < 6;
      sky.set(dusk ? "#dce5f1" : night ? "#cbdff0" : "#e8f2fa");
      material.uniforms.waterColor.value.set(night ? "#6291b0" : dusk ? "#93b3cc" : "#79b1ca");
      material.uniforms.sunDirection.value.set(-.25, night ? .18 : dusk ? .28 : .5, -.6).normalize();
      renderer.render(scene, camera);
      if (textureReady) node.dataset.oceanReady = "true";
    };
    frame = requestAnimationFrame(draw);
    const lost = (event: Event) => { event.preventDefault(); setFailed(true); };
    renderer.domElement.addEventListener("webglcontextlost", lost);
    return () => { alive = false; cancelAnimationFrame(frame); observer.disconnect(); renderer.domElement.removeEventListener("webglcontextlost", lost); geometry.dispose(); material.dispose(); normals.dispose(); renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove(); };
  }, []);
  return <div ref={host} data-ocean-scene className="absolute inset-0 overflow-hidden rounded-md bg-[#e8f2fa]">
    {failed && <div className="absolute inset-0 grid place-content-center bg-[#dcecf7] text-sm text-[#345d7c]">当前设备使用静态海面底色</div>}
  </div>;
}

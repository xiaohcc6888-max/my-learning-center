"use client";

import Link from "next/link";
import { ArrowUpRight, ArrowsClockwise, Pause, Play, Sun, SunHorizon } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import styles from "./campus-welcome.module.css";
import { CampusClock } from "./campus-time";
import { useScene } from "@/context/scene-context";

const lights = [
  { id: "morning", label: "晨光", hour: 8.5, icon: SunHorizon },
  { id: "day", label: "晴昼", hour: 14, icon: Sun },
  { id: "dusk", label: "暮色", hour: 18.5, icon: SunHorizon },
] as const;
type Light = (typeof lights)[number]["id"] | "live";

export function CampusWelcome() {
  const scene = useRef<HTMLIFrameElement>(null);
  const [light, setLight] = useState<Light>("live");
  const { palette } = useScene();
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    function receive(event: MessageEvent) {
      if (event.origin !== window.location.origin || event.source !== scene.current?.contentWindow) return;
      if (event.data?.type === "campus:ready") { setReady(true); setPaused(reducedMotion.matches); }
      if (event.data?.type === "campus:error") setFailed(true);
    }
    window.addEventListener("message", receive);
    // A static campus photo remains visible if a device cannot initialize WebGL.
    const deadline = Date.now() + 20000;
    const timer = window.setInterval(() => {
      if (scene.current?.contentDocument?.documentElement.dataset.campusReady) {
        setReady(true);
        setPaused(reducedMotion.matches);
        window.clearInterval(timer);
      } else if (Date.now() > deadline) {
        setFailed(true);
        window.clearInterval(timer);
      }
    }, 250);
    return () => { window.removeEventListener("message", receive); window.clearInterval(timer); };
  }, []);

  useEffect(() => {
    if (!ready) return;
    scene.current?.contentWindow?.postMessage({ type: "campus:control", action: "palette", value: palette }, location.origin);
    if (light === "live") scene.current?.contentWindow?.postMessage({ type: "campus:control", action: "live" }, location.origin);
    else scene.current?.contentWindow?.postMessage({ type: "campus:control", action: "light", value: lights.find((item) => item.id === light)!.hour }, location.origin);
  }, [ready, light, palette]);

  function command(action: string, value?: number | boolean) {
    scene.current?.contentWindow?.postMessage({ type: "campus:control", action, value }, window.location.origin);
  }

  return (
    <main className={styles.welcome} data-light={light}>
      <header className={styles.header}>
        <div className={styles.brand}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/campus/hznu-crest.jpg" alt="杭州师范大学校徽" className={styles.crest} />
          <div className={styles.identity}>
          <span className={styles.school}>杭州师范大学</span>
          <span className={styles.schoolEnglish} lang="en">Hangzhou Normal University</span>
          </div>
        </div>
        <CampusClock />
      </header>

      <section className={styles.hero} aria-labelledby="welcome-title">
        <div className={styles.introduction}>
          <h1 id="welcome-title" className={styles.title}>我的<span>学习空间</span></h1>
          <Link href="/dashboard" className={styles.enter}>
            进入学习空间 <ArrowUpRight size={21} weight="regular" aria-hidden="true" />
          </Link>
        </div>

        <figure className={styles.campus}>
          <div className={styles.scene} aria-busy={!ready && !failed}>
            {/* The photo is also the first paint while the local 3D scene loads. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img className={styles.photo} src="/campus/building.jpg" alt="杭州师范大学行政楼实景" />
            <iframe
              ref={scene}
              title="杭师大行政楼，可拖动旋转的三维场景"
              src="/campus/cover.html?embedded=1"
              className={styles.frame}
              data-ready={ready && !failed}
              hidden={failed}
              onLoad={() => {
                if (scene.current?.contentDocument?.documentElement.dataset.campusReady) setReady(true);
              }}
              onError={() => setFailed(true)}
            />
            {!ready && !failed && <span className={styles.loading} role="status">正在展开校园光景…</span>}
          </div>
          <figcaption className={styles.caption}>
            {!failed && <div className={styles.sceneActions}>
              <button type="button" disabled={!ready} onClick={() => { command("pause", !paused); setPaused(!paused); }} aria-label={paused ? "继续场景动画" : "暂停场景动画"} aria-pressed={paused}>
                {paused ? <Play size={17} aria-hidden="true" /> : <Pause size={17} aria-hidden="true" />}
              </button>
              <button type="button" disabled={!ready} onClick={() => { command("reset"); setPaused(false); }} aria-label="重置场景"><ArrowsClockwise size={18} aria-hidden="true" /></button>
            </div>}
          </figcaption>
        </figure>
      </section>

      <footer className={styles.footer}>
        <div className={styles.motto} aria-label="杭师大校训：勤慎诚恕，博雅精进"><span>勤慎诚恕</span><span>博雅精进</span></div>
        <div className={styles.lightControl} role="group" aria-label="校园光影">
          <span className={styles.lightLabel}>校园光影</span>
          <button type="button" aria-pressed={light === "live"} onClick={() => setLight("live")}>跟随此刻</button>
          {lights.map(({ id, label, icon: Icon }) => <button key={id} type="button" aria-pressed={light === id} onClick={() => setLight(id)}><Icon size={17} aria-hidden="true" />{label}</button>)}
        </div>
        <span className={styles.personal}>个人学习项目</span>
      </footer>
    </main>
  );
}

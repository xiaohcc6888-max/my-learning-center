"use client";

import { useEffect, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";

/**
 * 全站工作台安静顺滑的切页呈现舞台（参考 designbookmark 极简克制微浮聚焦）：
 * - 点击导航栏时在页面最顶边显示 2px 极细主题进度线，不遮挡、不横扫正文区域；
 * - 目标页面落位后以轻柔微浮 + 瞬时聚焦直接呈现，无任何全屏横线/遮罩干扰视线。
 */
export function RouteTransitionStage({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [navPending, setNavPending] = useState(false);

  useEffect(() => {
    const onRouteStart = (event: Event) => {
      const targetHref = (event as CustomEvent<string>).detail;
      if (targetHref && targetHref !== pathname) {
        setNavPending(true);
      }
    };
    window.addEventListener("workspace:route-start", onRouteStart);
    return () => window.removeEventListener("workspace:route-start", onRouteStart);
  }, [pathname]);

  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      setNavPending(false);
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [pathname]);

  return (
    <>
      {navPending && (
        <div className="route-loading-bar" aria-hidden="true">
          <div className="route-loading-bar__runner" />
        </div>
      )}

      <div key={pathname} className="route-reveal-stage flex flex-1 flex-col">
        {children}
      </div>
    </>
  );
}

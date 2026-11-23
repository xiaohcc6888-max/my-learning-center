"use client";

import Link from "next/link";
import { ArrowLeft } from "@phosphor-icons/react";

export function AuthSceneShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="auth-scene relative flex min-h-[100dvh] items-stretch overflow-x-hidden overflow-y-auto bg-[#e8f2fa]">
      <section className="auth-campus-visual relative hidden min-h-[100dvh] flex-1 overflow-hidden lg:block" aria-label="杭师大校园学习空间">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/campus/building.jpg" alt="" className="auth-campus-visual__photo" />
        <div className="auth-campus-visual__content">
          <Link href="/" className="auth-campus-visual__brand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/campus/hznu-crest.jpg" alt="杭州师范大学校徽" className="auth-campus-visual__crest" />
            <span><strong>我的学习空间</strong><small>杭州师范大学 · 个人学习项目</small></span>
          </Link>
          <div className="auth-campus-visual__statement">
            <h2>从熟悉的校园，<br />回到自己的学习节奏。</h2>
            <p>整理课程，安排计划，留下专注与阅读的痕迹。这里是属于你的学习空间。</p>
          </div>
          <div className="auth-campus-visual__footer">
            <span>勤慎诚恕 · 博雅精进</span>
            <Link href="/" className="auth-campus-visual__back"><ArrowLeft className="size-4" />返回校园封面</Link>
          </div>
        </div>
      </section>
      <section className="auth-form-panel relative flex min-h-[100dvh] w-full flex-col lg:w-[480px] lg:shrink-0 lg:justify-center xl:w-[520px]">
        <div className="flex shrink-0 items-center justify-between px-5 pt-5 sm:px-8 lg:hidden">
          <Link href="/" className="auth-campus-visual__mobile-brand">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/campus/hznu-crest.jpg" alt="" className="auth-campus-visual__crest" />
            <span className="text-sm font-semibold">我的学习空间</span>
          </Link>
          <Link href="/" className="inline-flex items-center gap-1 text-xs font-medium text-[#126795] hover:underline">
            <ArrowLeft className="size-3.5" />
            返回封面
          </Link>
        </div>
        <div className="relative z-10 flex flex-1 items-center px-5 py-8 sm:px-10 sm:py-12 lg:flex-none lg:px-12 lg:py-16">
          <div className="mx-auto w-full max-w-[380px] px-1 sm:px-0">{children}</div>
        </div>
      </section>
    </div>
  );
}

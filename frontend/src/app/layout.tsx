import type { Metadata } from "next";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import ClickSpark from "@/components/landing/ClickSpark";
import { SceneProvider } from "@/context/scene-context";
import { CampusTimeProvider } from "@/components/campus/campus-time";
import "./globals.css";

export const metadata: Metadata = {
  title: "我的学习空间 - 个人学习与专注工作台",
  description: "记录学习计划、专注、打卡和知识积累，建立属于自己的成长节奏。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="zh-CN"
      className="h-full antialiased"
      // SSR 兜底：先给个默认场景，避免首帧闪白（SceneProvider 挂载后会用 localStorage 值覆盖）
      data-scene="cloud"
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        <SceneProvider>
          <CampusTimeProvider>
          <ThemeProvider
            attribute="class"
            defaultTheme="dark"
            enableSystem
            disableTransitionOnChange
          >
            <div className="relative z-10 flex flex-1 flex-col">
              {/* 不硬编码 sparkColor → 由组件自行读取 --primary CSS 变量，跟随场景变色 */}
              <ClickSpark sparkCount={8} sparkSize={10} sparkRadius={18} duration={450}>
                {children}
              </ClickSpark>
            </div>
            <Toaster closeButton />
          </ThemeProvider>
          </CampusTimeProvider>
        </SceneProvider>
      </body>
    </html>
  );
}

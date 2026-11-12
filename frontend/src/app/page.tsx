import Link from "next/link";

export default function CampusCover() {
  return <main className="fixed inset-0 bg-background">
    <iframe title="杭师大行政楼动态封面" src="/campus/cover.html" className="h-full w-full border-0" />
    <Link href="/dashboard" className="absolute bottom-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/20 bg-primary px-8 py-3 text-sm font-semibold text-primary-foreground shadow-xl transition-transform hover:scale-[1.02] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">进入我的学习空间 →</Link>
  </main>;
}

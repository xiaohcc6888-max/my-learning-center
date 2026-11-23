import { LearningBackdrop } from "@/components/campus/learning-backdrop";
import { RouteTransitionLoader } from "@/components/layout/route-loading";

export default function GlobalLoading() {
  return (
    <main
      className="global-loading relative flex min-h-[100dvh] items-center justify-center overflow-hidden text-foreground"
      style={{ backgroundColor: "var(--ws-base, var(--theme-background))" }}
    >
      <LearningBackdrop lightweight />
      <div className="relative z-10 w-full">
        <RouteTransitionLoader variant="default" />
      </div>
    </main>
  );
}

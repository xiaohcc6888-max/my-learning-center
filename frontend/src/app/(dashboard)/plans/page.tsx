import { requireAuth } from "@/lib/auth-utils";
import { backendFetch } from "@/lib/backend";
import type { Plan, PlanTask } from "@/types/models";
import { PlanList } from "@/components/plans/plan-list";
import { AiPlanButton } from "@/components/plans/ai-plan-button";
import { ChartLineUp, Flag, ListChecks, CheckCircle } from "@phosphor-icons/react/dist/ssr";
import type { PlanWithProgress } from "@/types";

export default async function PlansPage() {
  await requireAuth();
  const { plans } = await backendFetch<{ plans: (Plan & { tasks: PlanTask[] })[] }>("/plans");

  const plansWithProgress: PlanWithProgress[] = plans.map((plan) => {
    const totalTasks = plan.tasks.length;
    const completedTasks = plan.tasks.filter((t) => t.status === "done").length;
    return {
      id: plan.id,
      name: plan.name,
      description: plan.description,
      goal: plan.goal,
      startDate: plan.startDate,
      status: plan.status,
      createdAt: plan.createdAt,
      totalTasks,
      completedTasks,
      progress: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
    };
  });

  const averageProgress = plansWithProgress.length > 0
    ? Math.round(plansWithProgress.reduce((sum, plan) => sum + plan.progress, 0) / plansWithProgress.length)
    : 0;

  const totalTasks = plansWithProgress.reduce((sum, plan) => sum + plan.totalTasks, 0);
  const completedTasks = plansWithProgress.reduce((sum, plan) => sum + plan.completedTasks, 0);

  const overview = [
    { label: "全部计划", value: String(plansWithProgress.length), unit: "项", icon: ListChecks },
    { label: "平均进度", value: String(averageProgress), unit: "%", icon: ChartLineUp },
    { label: "已完成任务", value: String(completedTasks), unit: `/ ${totalTasks}`, icon: CheckCircle },
  ];

  return (
    <div className="product-page product-page--redesigned">
      <header className="product-header">
        <div>
          <p className="product-eyebrow">学习路径</p>
          <h1 className="product-title">学习计划</h1>
          <p className="product-subtitle">把长期目标拆成每周可执行的小步，文档与任务进度自动同步。</p>
        </div>
        <AiPlanButton />
      </header>
      <section className="product-metrics mt-6 grid-cols-1 sm:grid-cols-3" aria-label="计划总览">
        {overview.map((item, index) => (
          <div key={item.label} className={`product-metric flex items-center gap-3.5 ${index > 0 ? "border-t border-border sm:border-t-0" : ""}`}>
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
              <item.icon className="size-5" weight="duotone" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-medium text-muted-foreground">{item.label}</p>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-foreground">
                {item.value}
                <span className="ml-1 text-xs font-normal text-muted-foreground">{item.unit}</span>
              </p>
            </div>
          </div>
        ))}
      </section>

      {plansWithProgress.length === 0 ? (
        <div className="product-panel mt-7 flex min-h-72 flex-col items-center justify-center border-dashed px-6 py-10 text-center">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-primary/12 text-primary">
            <Flag className="size-6" weight="duotone" />
          </span>
          <h2 className="mt-4 text-base font-semibold text-foreground">从一个明确的目标开始</h2>
          <p className="mt-1.5 max-w-sm text-sm leading-6 text-muted-foreground">
            告诉 AI 你的学习目标与周期，一键拆解阶段任务；也可以随时创建空白计划自由规划。
          </p>
          <div className="mt-5">
            <AiPlanButton label="AI 创建你的第一个计划" highlight />
          </div>
        </div>
      ) : (
        <section className="mt-7" aria-labelledby="plan-list-title">
          <div className="mb-4 flex items-center justify-between border-b border-border/70 pb-3">
            <h2 id="plan-list-title" className="text-sm font-semibold text-foreground">
              全部计划
            </h2>
            <span className="rounded-full border border-border/70 bg-[var(--surface-panel-bg)] px-2.5 py-0.5 text-xs font-medium tabular-nums text-foreground">
              共 {plansWithProgress.length} 项
            </span>
          </div>
          <PlanList plans={plansWithProgress} />
        </section>
      )}
    </div>
  );
}

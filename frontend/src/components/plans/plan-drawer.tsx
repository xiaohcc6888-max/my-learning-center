"use client";

import { useEffect, useState, useCallback, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { X, CheckCircle, Circle, CircleDashed, ListChecks, PencilSimple, Check } from "@phosphor-icons/react";
import { motion, AnimatePresence } from "motion/react";
import { toast } from "sonner";
import type { PlanWithProgress, PlanTaskInfo } from "@/types";
import { dustDissolve } from "@/lib/dust-dissolve";

interface Props {
  plan: PlanWithProgress | null;
  onClose: () => void;
  onRefresh: () => void;
  /** 标题保存成功后立即回调，让父级同步选中的计划（抽屉显示不用重开） */
  onPlanNameChange?: (name: string) => void;
}

export function PlanDrawer({ plan, onClose, onRefresh, onPlanNameChange }: Props) {
  const [tasks, setTasks] = useState<PlanTaskInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [toggling, setToggling] = useState<Set<string>>(new Set());
  const [stale, setStale] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [saving, setSaving] = useState(false);
  // Portal 必须等客户端挂载后才能拿到 document.body（SSR/首屏 hydration 时不渲染）
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

  // 抽屉打开 / 切换计划时重置本地状态（渲染期同步 props 状态，避免在 effect 里同步 setState）
  const planKey = plan?.id ?? null;
  const [lastPlanKey, setLastPlanKey] = useState<string | null>(planKey);
  if (planKey !== lastPlanKey) {
    setLastPlanKey(planKey);
    setTasks([]);
    setLoading(plan != null);
    setStale(false);
    setSyncing(false);
    setEditing(false);
    setEditName(plan?.name ?? "");
  }

  // 从服务端拉取权威任务列表和文档同步状态
  const loadTasks = useCallback(async (planId: string): Promise<{ tasks: PlanTaskInfo[]; stale: boolean }> => {
    const res = await fetch(`/api/plans/${planId}/tasks`);
    if (!res.ok) throw new Error("加载任务失败");
    const data = (await res.json()) as { tasks?: PlanTaskInfo[]; stale?: boolean };
    return { tasks: data.tasks ?? [], stale: !!data.stale };
  }, []);

  // 按当前文档同步任务，不访问在线模型。
  const syncTasks = async () => {
    if (!plan || syncing) return;
    setSyncing(true);
    try {
      const res = await fetch(`/api/plans/${plan.id}/tasks`, { method: "POST" });
      if (!res.ok) throw new Error("同步失败");
      const data = (await res.json()) as { created?: number; updated?: number; deleted?: number };
      const refreshed = await loadTasks(plan.id);
      setTasks(refreshed.tasks);
      setStale(refreshed.stale);
      const parts = [`新增 ${data.created ?? 0} 项`];
      if (data.deleted) parts.push(`移除 ${data.deleted} 项`);
      toast.success(`已从文档同步任务（${parts.join("，")}）`);
      onRefresh();
    } catch {
      toast.error("同步任务失败，请重试");
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => {
    if (!plan) return;
    let cancelled = false;
    loadTasks(plan.id)
      .then(({ tasks, stale }) => {
        if (cancelled) return;
        setTasks(tasks);
        setStale(stale);
      })
      .catch(() => { if (!cancelled) { setTasks([]); setStale(false); } })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [plan, loadTasks]);

  useEffect(() => {
    if (plan) {
      document.body.style.overflow = "hidden";
      document.body.classList.add("drawer-active");
    } else {
      document.body.style.overflow = "";
      document.body.classList.remove("drawer-active");
    }
    return () => {
      document.body.style.overflow = "";
      document.body.classList.remove("drawer-active");
    };
  }, [plan]);

  // 切换任务状态：有改动才自动刷新任务列表
  const toggleTask = useCallback(async (task: PlanTaskInfo, row?: HTMLElement | null) => {
    if (!plan) return;
    if (task.status !== "done" && row) {
      const effect = dustDissolve(row);
      if (effect) {
        row.style.opacity = "0";
        row.style.pointerEvents = "none";
        void effect.finally(() => {
          row.style.opacity = "";
          row.style.pointerEvents = "";
        });
      }
    }
    setToggling((prev) => new Set(prev).add(task.id));
    const newStatus: PlanTaskInfo["status"] = task.status === "done" ? "pending" : "done";
    try {
      const res = await fetch(`/api/plans/${plan.id}/tasks`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ taskId: task.id, status: newStatus }),
      });
      if (!res.ok) throw new Error("更新失败");
      const updatedTask = (await res.json()) as PlanTaskInfo;

      // 有改动才刷新：服务端状态确实变了，才更新本地并重新拉取任务列表
      if (updatedTask.status === task.status) return;

      const optimistic = tasks.map((t) =>
        t.id === task.id ? { ...t, status: updatedTask.status, completedAt: updatedTask.completedAt } : t
      );
      setTasks(optimistic); // 先乐观更新，勾选立即生效

      // 重新拉取服务端任务列表，确保勾选状态一致
      const refreshed = await loadTasks(plan.id).catch(() => null);
      if (refreshed) { setTasks(refreshed.tasks); setStale(refreshed.stale); }

      if ((refreshed?.tasks ?? optimistic).every((t) => t.status === "done")) {
        // 内部标记计划为非活跃（agent 用它区分活跃计划），用户侧不展示"已完成"状态
        await fetch(`/api/plans/${plan.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "completed" }),
        });
        toast.success("全部任务完成！");
      }
      onRefresh();
    } catch {
      toast.error("更新失败");
    } finally {
      setToggling((prev) => { const next = new Set(prev); next.delete(task.id); return next; });
    }
  }, [plan, tasks, loadTasks, onRefresh]);

  // 保存任务编辑
  // 保存计划标题（手动编辑，不经过 AI）
  const savePlan = async () => {
    if (!plan || !editName.trim()) return;
    setSaving(true);
    try {
      const response = await fetch(`/api/plans/${plan.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: editName.trim() }),
      });
      if (!response.ok) throw new Error("保存失败");
      toast.success("计划已更新");
      onPlanNameChange?.(editName.trim());
      setEditing(false);
      onRefresh();
    } catch {
      toast.error("保存失败");
    } finally { setSaving(false); }
  };

  const isOpen = !!plan;
  const completed = tasks.filter((t) => t.status === "done").length;
  const total = tasks.length;
  const progress = total > 0 ? Math.round((completed / total) * 100) : 0;

  return mounted && typeof document !== "undefined"
    ? createPortal(
        <>
          <AnimatePresence>
            {isOpen && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.25, ease: "easeOut" }}
                onClick={onClose}
                className="fixed inset-0 z-40 bg-black/55 backdrop-blur-[3px]"
              />
            )}
          </AnimatePresence>

          <AnimatePresence>
            {isOpen && plan && (
              <motion.div
                role="dialog"
                aria-modal="true"
                aria-label={`${plan.name} 任务清单`}
                initial={{ x: "100%" }}
                animate={{ x: "0%" }}
                exit={{ x: "calc(100% + 24px)" }}
                transition={{ type: "spring", damping: 32, stiffness: 340, mass: 0.9 }}
                data-dissolve-surface
                className="fixed inset-y-0 right-0 z-50 flex h-full w-full flex-col
                           rounded-l-2xl
                           border-l border-white/10
                           bg-[var(--surface-nav-bg)]/95 text-foreground
                           shadow-[0_-8px_40px_-12px_rgba(0,0,0,0.55),_-18px_0_50px_-18px_rgba(0,0,0,0.55)]
                           backdrop-blur-2xl
                           sm:w-[48%] md:w-[44%] lg:w-[36%] xl:w-[32%]"
              >
                {/* 左侧抽屉抓手：提示这是从右屏滑入的面板 */}
                <div
                  aria-hidden
                  className="pointer-events-none absolute left-[6px] top-1/2 z-10 flex h-16 -translate-y-1/2 flex-col items-center justify-center gap-1.5 opacity-70"
                >
                  <span className="h-8 w-[3px] rounded-full bg-white/[0.15] shadow-[0_0_4px_rgba(255,255,255,0.08)]" />
                </div>

                {/* 头部：标题可手动编辑 */}
                <div className="flex shrink-0 items-start gap-3 border-b border-white/8 px-5 pt-4 pb-3">
                  <div className="min-w-0 flex-1">
                    {editing ? (
                      <input autoFocus value={editName} onChange={(e) => setEditName(e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Enter") void savePlan(); if (e.key === "Escape") { setEditing(false); setEditName(plan.name); } }}
                        className="w-full bg-transparent text-lg font-semibold outline-none border-b-2 border-primary pb-0.5" />
                    ) : (
                      <h2 className="text-lg font-semibold truncate">{plan.name}</h2>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {editing ? (
                      <>
                        <button onClick={() => void savePlan()} disabled={saving || !editName.trim()}
                          className="rounded-lg p-1.5 text-primary hover:bg-white/10 transition disabled:opacity-30">
                          <Check className="h-5 w-5" weight="bold" />
                        </button>
                        <button onClick={() => { setEditing(false); setEditName(plan.name); }}
                          className="rounded-lg p-1.5 text-muted-foreground hover:bg-white/10 hover:text-foreground transition">
                          <X className="h-5 w-5" weight="bold" />
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        aria-label="编辑计划名称"
                        onClick={() => setEditing(true)}
                        className="rounded-lg p-1.5 text-muted-foreground hover:bg-white/10 hover:text-foreground transition"
                      >
                        <PencilSimple className="h-5 w-5" weight="bold" />
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label="关闭任务清单"
                      onClick={onClose}
                      className="rounded-lg p-1.5 text-muted-foreground hover:bg-white/10 hover:text-foreground transition"
                    >
                      <X className="h-5 w-5" weight="bold" />
                    </button>
                  </div>
                </div>

                {/* 进度 */}
                <div className="shrink-0 border-b border-border/60 px-5 py-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-medium text-muted-foreground">任务进度</span>
                    <span className="text-xs font-semibold tabular-nums text-foreground">
                      {completed}/{total} 项 · {progress}%
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-[var(--surface-track)]">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-500"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                </div>

                {/* 任务列表 */}
                <div className="flex-1 overflow-y-auto px-5 py-4">
                  {/* 文档改动后任务过期提示 */}
                  {stale && (
                    <div className="mb-3 rounded-xl border border-amber-500/35 bg-amber-500/12 px-3.5 py-2.5">
                      <p className="text-xs font-medium leading-5 text-foreground">
                        文档中的任务有改动，点击「同步任务」更新清单
                      </p>
                    </div>
                  )}

                  {syncing && (
                    <div className="mb-3 rounded-xl border border-primary/25 bg-primary/[0.08] px-3.5 py-2.5">
                      <div className="flex items-center gap-2">
                        <span className="size-1.5 shrink-0 animate-pulse rounded-full bg-primary" />
                        <p className="text-xs font-medium text-primary">正在从文档同步任务，请稍候…</p>
                      </div>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[var(--surface-track)]">
                        <div className="h-full w-1/3 animate-indeterminate rounded-full bg-primary" />
                      </div>
                    </div>
                  )}

                  {/* 任务清单头部：只同步文档中的勾选项 */}
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-semibold text-muted-foreground">任务清单</span>
                    <button
                      type="button"
                      onClick={() => void syncTasks()}
                      disabled={syncing || loading}
                      className="flex min-h-9 items-center gap-1.5 rounded-lg border border-border/70 px-2.5 py-1 text-xs font-medium text-foreground transition hover:bg-foreground/[0.06] disabled:opacity-50"
                    >
                      <ListChecks className="size-3.5 text-primary" />
                      {syncing ? "同步中…" : "同步任务"}
                    </button>
                  </div>

                  {loading ? (
                    <div className="flex justify-center py-10">
                      <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                    </div>
                  ) : tasks.length === 0 && !syncing ? (
                    <p className="py-8 text-center text-xs leading-6 text-muted-foreground">
                      还没有任务，可在计划文档的「## 任务安排」中写入任务项，再点击「同步任务」。
                    </p>
                  ) : (
                    <div className="space-y-1">
                      {tasks.map((task) => {
                              const isToggling = toggling.has(task.id);
                              return (
                                <div key={task.id} data-task-row data-task-status={task.status} className="group/task flex items-start gap-2.5 rounded-lg px-2 py-2 hover:bg-white/[0.03]">
                                  {/* 勾选 */}
                                  <button data-dissolve-check onClick={(event) => {
                                    if (isToggling) return;
                                    const row = (event.currentTarget as HTMLElement).closest("[data-task-row]") as HTMLElement | null;
                                    void toggleTask(task, row);
                                  }} disabled={isToggling}
                                    className="shrink-0 mt-0.5 cursor-pointer disabled:opacity-50">
                                    {task.status === "done" ? (
                                      <CheckCircle className="h-4 w-4 text-primary" weight="fill" />
                                    ) : task.status === "in_progress" ? (
                                      <CircleDashed className="h-4 w-4 text-primary/60" weight="fill" />
                                    ) : (
                                      <Circle className="h-4 w-4 text-muted-foreground/30" />
                                    )}
                                  </button>

                                  {/* 文字区域也可点击打勾 */}
                                  <div
                                    className="min-w-0 flex-1 cursor-pointer"
                                    onClick={(event) => {
                                      if (isToggling) return;
                                      const row = (event.currentTarget as HTMLElement).closest("[data-task-row]") as HTMLElement | null;
                                      void toggleTask(task, row);
                                    }}
                                  >
                                    <p data-dissolve-title className={`text-sm ${task.status === "skipped" ? "line-through text-muted-foreground/50" : task.status === "done" ? "text-muted-foreground" : "text-foreground"}`}>
                                      {task.title}
                                    </p>
                                    {task.category && (
                                      <div className="mt-0.5">
                                        <span data-dissolve-meta className="text-[10px] text-muted-foreground/60">{task.category === "study" ? "学习" : task.category === "project" ? "项目" : task.category === "review" ? "复习" : "练习"}</span>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                      })}
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </>,
        document.body
      )
    : null;
}

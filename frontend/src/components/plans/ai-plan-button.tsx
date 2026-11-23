"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Sparkle, Plus } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { createPlanWithAI, createBlankPlan } from "@/app/(dashboard)/plans/actions";

/** AI 一键生成计划：填要求 → 由 AI 生成标准计划与任务清单 */
export function AiPlanButton({
  label = "新建计划",
  highlight = false,
}: {
  label?: string;
  highlight?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [goal, setGoal] = useState("");
  const [weeks, setWeeks] = useState("");
  const [hoursPerDay, setHoursPerDay] = useState("");
  const [courses, setCourses] = useState("");
  const [notes, setNotes] = useState("");

  async function handleGenerate() {
    if (busy) return;
    if (!name.trim() || !goal.trim()) {
      toast.error("请填写计划名称和学习目标");
      return;
    }
    setBusy(true);
    try {
      const result = await createPlanWithAI({
        name: name.trim(),
        goal: goal.trim(),
        weeks: weeks ? Number(weeks) : undefined,
        hoursPerDay: hoursPerDay ? Number(hoursPerDay) : undefined,
        courses: courses.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      if (!result.success || !result.data) {
        toast.error(!result.success ? result.error : "生成失败");
        return;
      }
      toast.success("计划已生成");
      setOpen(false);
      router.push(`/plans/${result.data.planId}/studio`);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleBlank() {
    if (busy) return;
    setBusy(true);
    try {
      const result = await createBlankPlan();
      if (!result.success || !result.data) {
        toast.error(!result.success ? result.error : "创建失败");
        return;
      }
      setOpen(false);
      router.push(`/plans/${result.data.planId}/studio?focusAi=1`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>
        {highlight ? (
          <Sparkle className="h-4 w-4 mr-1.5" weight="fill" />
        ) : (
          <Plus className="h-4 w-4 mr-1.5" weight="bold" />
        )}
        {label}
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>新建学习计划</DialogTitle>
          <DialogDescription>
            填写学习目标后可由 AI 一键生成完整计划与任务清单；也可以先建空白计划自由编辑。
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="ai-plan-name">计划名称 *</Label>
            <Input
              id="ai-plan-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例如：六级冲刺计划"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ai-plan-goal">学习目标 *</Label>
            <Textarea
              id="ai-plan-goal"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              rows={3}
              placeholder="例如：12 周内通过英语六级，听力正确率 70% 以上"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="ai-plan-weeks">周期（周）</Label>
              <Input
                id="ai-plan-weeks"
                type="number"
                min={1}
                max={52}
                value={weeks}
                onChange={(e) => setWeeks(e.target.value)}
                placeholder="如 12"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ai-plan-hours">每天投入（小时）</Label>
              <Input
                id="ai-plan-hours"
                type="number"
                min={0.5}
                max={16}
                step={0.5}
                value={hoursPerDay}
                onChange={(e) => setHoursPerDay(e.target.value)}
                placeholder="如 2"
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="ai-plan-courses">课程 / 教材（可选）</Label>
            <Input
              id="ai-plan-courses"
              value={courses}
              onChange={(e) => setCourses(e.target.value)}
              placeholder="例如：六级真题、恋练有词"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="ai-plan-notes">补充说明（可选）</Label>
            <Textarea
              id="ai-plan-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="考试日期、薄弱项、其它约束"
            />
          </div>

          <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-xs leading-5 text-muted-foreground">
            生成结果将包含：<span className="font-medium text-foreground">目标 · 计划说明 · 学习指导 · 任务安排</span>
            ，任务可直接在计划里打勾。
          </div>

          <div className="flex flex-wrap gap-2 pt-1">
            <Button onClick={() => void handleGenerate()} disabled={busy}>
              <Sparkle className="h-4 w-4 mr-1.5" weight="fill" />
              {busy ? "生成中…" : "AI 一键生成"}
            </Button>
            <Button variant="outline" onClick={() => void handleBlank()} disabled={busy}>
              空白计划
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

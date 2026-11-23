"use client";

import { useRef, useState } from "react";
import { Check, ListChecks, PencilSimple, Plus, Sparkle, Trash } from "@phosphor-icons/react";
import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { useTodos } from "@/lib/use-todos";
import type { TodoInfo } from "@/types";
import { cn } from "@/lib/utils";
import { SparkleBurst } from "@/components/ui/sparkle-burst";
import { dustDissolve } from "@/lib/dust-dissolve";

export function LocalTodoPanel() {
  const { todos, loaded, addTodo, toggleTodo, removeTodo, updateTitle } = useTodos();
  const [value, setValue] = useState("");
  const reduceMotion = useReducedMotion();

  if (!loaded) {
    return (
      <section
        aria-label="今日待办"
        className="flex h-[360px] w-full flex-col items-center justify-center rounded-2xl border border-[var(--surface-panel-border)] bg-[var(--surface-panel-bg)] shadow-[var(--surface-panel-shadow)] lg:h-full lg:min-h-0"
      >
        <div className="size-5 animate-spin rounded-full border-2 border-primary/25 border-t-primary" />
        <p className="mt-2.5 text-xs text-muted-foreground">正在加载今日待办…</p>
      </section>
    );
  }

  const active = todos.filter((todo) => !todo.completed);
  const done = todos.filter((todo) => todo.completed);
  const orderedTodos = [...active, ...done];

  const total = todos.length;
  const completedCount = done.length;
  const progress = total > 0 ? Math.round((completedCount / total) * 100) : 0;

  const handleAdd = () => {
    const trimmed = value.trim();
    if (!trimmed) return;
    addTodo(trimmed);
    setValue("");
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleAdd();
    }
  };

  return (
    <section
      data-dissolve-surface
      className="relative flex h-[370px] w-full min-w-0 shrink-0 flex-col overflow-hidden rounded-2xl border border-[var(--surface-panel-border)] bg-[var(--surface-panel-bg)] shadow-[var(--surface-panel-shadow)] backdrop-blur-xl lg:h-full lg:min-h-0"
      aria-label="今日待办"
    >
      {/* 标题与进度 */}
      <header className="relative flex items-center justify-between gap-3 px-4 pb-3 pt-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/12 text-primary">
            <ListChecks className="size-4" weight="duotone" />
          </div>
          <div className="min-w-0 leading-tight">
            <h3 className="truncate text-sm font-semibold text-foreground">今日待办</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              {total === 0
                ? "从一件小事开始"
                : active.length > 0
                  ? `还有 ${active.length} 项等待完成`
                  : "今日清单已全部完成"}
            </p>
          </div>
        </div>
        <span
          aria-label={`已完成 ${completedCount} 项，共 ${total} 项`}
          className="shrink-0 rounded-full border border-border/70 bg-foreground/[0.04] px-2.5 py-1 text-xs font-semibold tabular-nums text-foreground"
        >
          {completedCount}/{total}
        </span>
      </header>

      {/* 清晰可见的进度轨道 */}
      <div className="mx-4 h-1.5 overflow-hidden rounded-full bg-[var(--surface-track)]">
        <motion.div
          className="h-full rounded-full bg-primary"
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
          transition={{ type: "spring", stiffness: 180, damping: 28 }}
        />
      </div>

      {/* 快速添加 */}
      <div className="px-3.5 pb-2 pt-3">
        <div className="group flex min-h-11 items-center gap-2 rounded-xl border border-[var(--surface-input-border)] bg-[var(--surface-input-bg)] pl-3 transition-colors focus-within:border-primary/50 focus-within:bg-[var(--surface-elevated)]">
          <Plus className="size-4 shrink-0 text-muted-foreground transition-colors group-focus-within:text-primary" weight="bold" />
          <input
            type="text"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="写下今天要完成的事…"
            aria-label="添加待办"
            className="min-h-11 min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground sm:text-[13px]"
          />
          <button
            type="button"
            onClick={handleAdd}
            disabled={!value.trim()}
            aria-label="添加到清单"
            className="flex size-11 shrink-0 items-center justify-center rounded-lg text-primary transition-colors hover:bg-primary/12 disabled:pointer-events-none disabled:opacity-30"
          >
            <Check className="size-4" weight="bold" />
          </button>
        </div>
      </div>

      {/* 单一清单：完成时触发轻柔粒子反馈并平滑移至队尾 */}
      <div className="theme-scrollbar thin-scrollbar min-h-0 flex-1 overflow-y-auto px-2.5 pb-3 pt-1">
        <AnimatePresence mode="popLayout">
          {total === 0 && (
            <motion.div
              key="todo-empty"
              initial={reduceMotion ? false : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="flex h-full min-h-44 flex-col items-center justify-center px-5 text-center"
            >
              <motion.div
                className="relative flex size-11 items-center justify-center text-primary/70"
                initial={false}
                animate={reduceMotion ? undefined : { y: [0, -3, 0] }}
                transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
              >
                <span className="absolute inset-0 rounded-full border border-primary/15" />
                <Sparkle className="size-5" weight="duotone" />
              </motion.div>
              <p className="mt-3 text-[13px] font-medium text-foreground">留一点空间给今天</p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">写下一件小事，然后专心完成它</p>
            </motion.div>
          )}

          {orderedTodos.map((todo) => (
            <TodoItem
              key={todo.id}
              todo={todo}
              onToggle={() => toggleTodo(todo.id)}
              onRemove={() => removeTodo(todo.id)}
              onUpdateTitle={(title) => updateTitle(todo.id, title)}
            />
          ))}
        </AnimatePresence>
      </div>
    </section>
  );
}

function TodoItem({
  todo,
  onToggle,
  onRemove,
  onUpdateTitle,
}: {
  todo: TodoInfo;
  onToggle: () => void;
  onRemove: () => void;
  onUpdateTitle: (title: string) => void;
}) {
  const completed = todo.completed;
  const rowRef = useRef<HTMLDivElement>(null);
  const [editing, setEditing] = useState(false);
  const [burst, setBurst] = useState(0);
  const [editValue, setEditValue] = useState("");

  const startEdit = () => {
    setEditValue(todo.title);
    setEditing(true);
  };
  const saveEdit = () => {
    const trimmed = editValue.trim();
    setEditing(false);
    if (trimmed && trimmed !== todo.title) onUpdateTitle(trimmed);
  };
  const cancelEdit = () => {
    setEditing(false);
    setEditValue(todo.title);
  };
  const triggerToggle = () => {
    if (!completed) {
      setBurst((value) => value + 1);
      // 借鉴 Dissolve 轻柔消散手感：不阻塞状态保存，仅作短促的视觉完成反馈
      dustDissolve(rowRef.current, { duration: 440, grain: 5 });
    }
    onToggle();
  };

  return (
    <motion.div
      ref={rowRef}
      layout
      initial={{ opacity: 0, y: -5, scale: 0.985 }}
      animate={{ opacity: completed ? 0.72 : 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, x: -12, scale: 0.97 }}
      transition={{
        layout: { type: "spring", stiffness: 420, damping: 36 },
        opacity: { duration: 0.2 },
        scale: { duration: 0.2 },
      }}
      role="checkbox"
      aria-checked={completed}
      tabIndex={editing ? -1 : 0}
      onClick={editing ? undefined : triggerToggle}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (editing) return;
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          triggerToggle();
        }
      }}
      className={cn(
        "group relative mb-1 flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl px-2.5 py-2 outline-none transition-colors",
        "hover:bg-foreground/[0.045] focus-visible:bg-foreground/[0.06] focus-visible:ring-2 focus-visible:ring-primary/30",
      )}
    >
      <SparkleBurst fireKey={burst} className="left-4 top-1/2" />
      {editing ? (
        <input
          autoFocus
          value={editValue}
          onChange={(e) => setEditValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              saveEdit();
            }
            if (e.key === "Escape") {
              e.preventDefault();
              cancelEdit();
            }
          }}
          onBlur={saveEdit}
          aria-label={`编辑待办：${todo.title}`}
          className="min-h-9 min-w-0 flex-1 rounded-lg border border-primary/40 bg-[var(--surface-elevated)] px-2.5 py-1 text-[13px] text-foreground outline-none focus:border-primary"
        />
      ) : (
        <>
          {/* 勾选圆钮（220ms 轻弹动效） */}
          <motion.span
            data-dissolve-check
            animate={completed ? { scale: [1, 1.22, 1] } : { scale: 1 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className={cn(
              "flex size-[18px] shrink-0 items-center justify-center rounded-full border-2 transition-all",
              completed
                ? "border-primary bg-primary text-primary-foreground shadow-[0_0_8px_color-mix(in_srgb,var(--theme-primary)_45%,transparent)]"
                : "border-muted-foreground/45 text-transparent group-hover:border-primary/75",
            )}
          >
            {completed ? <Check className="size-3" weight="bold" /> : null}
          </motion.span>

          {/* 标题 */}
          <span
            data-dissolve-title
            className={cn(
              "min-w-0 flex-1 truncate text-[13px] leading-5 transition-colors",
              completed ? "text-muted-foreground line-through decoration-muted-foreground/60" : "font-medium text-foreground",
            )}
          >
            {todo.title}
          </span>

          {/* 编辑 */}
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              startEdit();
            }}
            aria-label={`编辑待办：${todo.title}`}
            className="flex size-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-all hover:bg-primary/10 hover:text-foreground focus-visible:opacity-100 sm:size-8 sm:opacity-0 sm:group-hover:opacity-100"
          >
            <PencilSimple className="size-3.5" />
          </button>

          {/* 删除 */}
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onRemove();
            }}
            aria-label={`删除待办：${todo.title}`}
            className="flex size-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-all hover:bg-rose-500/12 hover:text-[var(--status-danger)] focus-visible:opacity-100 sm:size-8 sm:opacity-0 sm:group-hover:opacity-100"
          >
            <Trash className="size-3.5" />
          </button>
        </>
      )}
    </motion.div>
  );
}

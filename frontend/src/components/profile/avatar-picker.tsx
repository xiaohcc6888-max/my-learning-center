"use client";

import { useState } from "react";
import { toast } from "sonner";
import { USER_AVATAR_PRESETS, type UserAvatarPreset } from "@/lib/avatar-presets";

interface Props {
  current: string | null;
  onSelect: (id: string) => void;
}

export function AvatarPicker({ current, onSelect }: Props) {
  const [saving, setSaving] = useState<string | null>(null);

  async function handleSelect(preset: UserAvatarPreset) {
    if (preset.id === current) return;
    setSaving(preset.id);
    try {
      const response = await fetch("/api/user/avatar", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatar: preset.id }),
      });
      if (!response.ok) throw new Error("save failed");
      onSelect(preset.id);
      toast.success("头像已更新");
    } catch {
      toast.error("保存失败");
    } finally {
      setSaving(null);
    }
  }

  return (
    <div className="grid grid-cols-5 gap-2 sm:gap-3">
      {USER_AVATAR_PRESETS.map((preset) => {
        const isActive = current === preset.id;
        const isLoading = saving === preset.id;
        return (
          <button
            key={preset.id}
            type="button"
            onClick={() => void handleSelect(preset)}
            disabled={Boolean(saving)}
            aria-label={`选择头像 ${preset.id}`}
            aria-pressed={isActive}
            className={
              "aspect-square overflow-hidden rounded-2xl bg-foreground/[0.06] transition-all duration-200 ease-out " +
              (isActive
                ? "ring-2 ring-primary ring-offset-2 ring-offset-background scale-[1.04] "
                : "hover:scale-[1.06] hover:ring-1 hover:ring-foreground/25 ") +
              (isLoading ? "animate-pulse" : "")
            }
          >
            <img
              src={preset.src}
              alt=""
              draggable={false}
              loading="lazy"
              className="h-full w-full rounded-2xl object-cover"
            />
          </button>
        );
      })}
    </div>
  );
}

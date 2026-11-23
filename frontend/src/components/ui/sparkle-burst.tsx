"use client";

import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

const COLORS = ["var(--theme-primary)", "#f3c969", "#b76d87"];

const PARTICLES = Array.from({ length: 16 }, (_, index) => {
  const angle = (Math.PI * 2 * index) / 16 - Math.PI / 2;
  const radius = 24 + (index % 4) * 10;
  return {
    x: Math.cos(angle) * radius,
    y: Math.sin(angle) * radius,
    size: 4 + (index % 4),
    delay: (index % 5) * 0.01,
    color: COLORS[index % COLORS.length],
  };
});

export function SparkleBurst({
  fireKey,
  className,
}: {
  fireKey: number;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();
  if (reduceMotion || !fireKey) return null;

  return (
    <div aria-hidden="true" className={cn("pointer-events-none absolute z-20 h-0 w-0", className)}>
      <motion.span
        className="absolute left-0 top-0 size-8 -translate-x-1/2 -translate-y-1/2 rounded-full border border-primary/45"
        initial={{ scale: 0.25, opacity: 0.8 }}
        animate={{ scale: 2.6, opacity: 0 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
      />
      {PARTICLES.map((particle, index) => (
        <motion.span
          key={`${fireKey}-${index}`}
          className="absolute left-0 top-0 rounded-full"
          style={{
            width: particle.size,
            height: particle.size,
            backgroundColor: particle.color,
            boxShadow: "0 0 7px color-mix(in srgb, var(--theme-primary) 35%, transparent)",
          }}
          initial={{ x: 0, y: 0, opacity: 0, scale: 0.35 }}
          animate={{
            x: particle.x,
            y: particle.y,
            opacity: [0, 1, 1, 0],
            scale: [0.35, 1, 0.85, 0.15],
          }}
          transition={{ duration: 0.8, delay: particle.delay, ease: "easeOut" }}
        />
      ))}
    </div>
  );
}

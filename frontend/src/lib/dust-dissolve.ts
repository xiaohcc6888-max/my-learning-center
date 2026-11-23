type DustOptions = {
  duration?: number;
  grain?: number;
};

type Burst = {
  source: HTMLCanvasElement;
  x: number;
  y: number;
  w: number;
  h: number;
  grain: number;
  cols: number;
  rows: number;
  seeds: Float32Array;
  start: number;
  duration: number;
};

let overlay: HTMLCanvasElement | null = null;
let overlayContext: CanvasRenderingContext2D | null = null;
let overlayDpr = 1;
let bursts: Burst[] = [];
let frameId = 0;

function ensureOverlay() {
  if (typeof window === "undefined" || overlay) return;

  overlayDpr = Math.min(2, window.devicePixelRatio || 1);
  overlay = document.createElement("canvas");
  overlay.setAttribute("aria-hidden", "true");
  overlay.style.cssText =
    "position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:2147483000";
  overlay.width = Math.max(1, Math.ceil(window.innerWidth * overlayDpr));
  overlay.height = Math.max(1, Math.ceil(window.innerHeight * overlayDpr));
  document.body.appendChild(overlay);
  overlayContext = overlay.getContext("2d");
  window.addEventListener("resize", resizeOverlay);
}

function resizeOverlay() {
  if (!overlay) return;
  overlayDpr = Math.min(2, window.devicePixelRatio || 1);
  overlay.width = Math.max(1, Math.ceil(window.innerWidth * overlayDpr));
  overlay.height = Math.max(1, Math.ceil(window.innerHeight * overlayDpr));
}

function paintRow(row: HTMLElement): { source: HTMLCanvasElement; w: number; h: number } | null {
  const rect = row.getBoundingClientRect();
  if (rect.width < 8 || rect.height < 8) return null;

  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const source = document.createElement("canvas");
  source.width = Math.max(1, Math.ceil(rect.width * dpr));
  source.height = Math.max(1, Math.ceil(rect.height * dpr));
  const context = source.getContext("2d");
  if (!context) return null;
  context.scale(dpr, dpr);

  const surface = row.closest<HTMLElement>("[data-dissolve-surface]");
  const surfaceBackground = surface ? getComputedStyle(surface).backgroundColor : "";
  if (surfaceBackground && surfaceBackground !== "rgba(0, 0, 0, 0)" && surfaceBackground !== "transparent") {
    context.fillStyle = surfaceBackground;
    context.fillRect(0, 0, rect.width, rect.height);
    context.fillRect(0, 0, rect.width, rect.height);
  }

  const rowStyle = getComputedStyle(row);
  const background = rowStyle.backgroundColor;
  if (background && background !== "rgba(0, 0, 0, 0)" && background !== "transparent") {
    context.fillStyle = background;
    const radius = Math.min(12, parseFloat(rowStyle.borderRadius) || 8);
    context.beginPath();
    if (typeof context.roundRect === "function") context.roundRect(0, 0, rect.width, rect.height, radius);
    else context.rect(0, 0, rect.width, rect.height);
    context.fill();
  }

  const primary = getComputedStyle(document.documentElement).getPropertyValue("--theme-primary").trim() || "#126795";
  context.save();
  context.globalAlpha = 0.42;
  context.fillStyle = primary;
  context.fillRect(0, 0, rect.width, rect.height);
  context.restore();

  const check = row.querySelector<HTMLElement>("[data-dissolve-check]");
  if (check) {
    const checkRect = check.getBoundingClientRect();
    const icon = check.querySelector("svg");
    const checkStyle = getComputedStyle(icon || check);
    const borderColor = getComputedStyle(check).borderColor;
    const color = icon
      ? checkStyle.color
      : borderColor && borderColor !== "rgba(0, 0, 0, 0)" && borderColor !== "transparent"
        ? borderColor
        : checkStyle.color;
    const cx = checkRect.left - rect.left + checkRect.width / 2;
    const cy = checkRect.top - rect.top + checkRect.height / 2;
    const radius = Math.max(4, Math.min(checkRect.width, checkRect.height) / 2 - 1);
    context.strokeStyle = color;
    context.lineWidth = 1.4;
    context.beginPath();
    context.arc(cx, cy, radius, 0, Math.PI * 2);
    context.stroke();
  }

  const title = row.querySelector<HTMLElement>("[data-dissolve-title]");
  if (title) {
    const titleRect = title.getBoundingClientRect();
    const titleStyle = getComputedStyle(title);
    const x = titleRect.left - rect.left;
    const y = titleRect.top - rect.top;
    context.font = `${titleStyle.fontWeight} ${titleStyle.fontSize} ${titleStyle.fontFamily}`;
    context.fillStyle = titleStyle.color;
    context.textBaseline = "top";
    context.fillText(
      (title.textContent || "").trim(),
      x,
      y + Math.max(0, (titleRect.height - parseFloat(titleStyle.fontSize)) / 2),
      Math.max(8, rect.width - x - 4),
    );
  }

  const meta = row.querySelector<HTMLElement>("[data-dissolve-meta]");
  if (meta) {
    const metaRect = meta.getBoundingClientRect();
    const metaStyle = getComputedStyle(meta);
    context.font = `${metaStyle.fontWeight} ${metaStyle.fontSize} ${metaStyle.fontFamily}`;
    context.fillStyle = metaStyle.color;
    context.textBaseline = "top";
    context.fillText(
      (meta.textContent || "").trim(),
      metaRect.left - rect.left,
      metaRect.top - rect.top,
      Math.max(8, rect.width - (metaRect.left - rect.left) - 4),
    );
  }

  return { source, w: rect.width, h: rect.height };
}

function frame(now: number) {
  const context = overlayContext;
  if (!overlay || !context) return;

  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, overlay.width, overlay.height);
  context.globalAlpha = 1;

  for (let index = bursts.length - 1; index >= 0; index--) {
    const burst = bursts[index];
    const progress = Math.min(1.1, ((now - burst.start) / burst.duration) * 1.1);
    if (progress >= 1.1) {
      bursts.splice(index, 1);
      continue;
    }

    const sourceDpr = burst.source.width / burst.w;
    for (let row = 0; row < burst.rows; row++) {
      for (let col = 0; col < burst.cols; col++) {
        const i = row * burst.cols + col;
        const k = i * 4;
        const delay = (col / Math.max(1, burst.cols - 1)) * 0.46 + burst.seeds[k] * 0.08;
        const t = Math.max(0, Math.min(1, (progress - delay) / 0.42));
        if (t <= 0) continue;

        const r1 = burst.seeds[k + 1];
        const r2 = burst.seeds[k + 2];
        const r3 = burst.seeds[k + 3];
        const ease = t * t;
        const lx = (col + 0.5) * burst.grain;
        const ly = (row + 0.5) * burst.grain;
        const cx = burst.x + lx + (18 + r1 * 82) * ease;
        const cy = burst.y + ly - (5 + r2 * 58) * ease + Math.sin(t * 6 + r3 * 6.28) * 3 * t;
        const scale = 1 - t * 0.55;
        const rotation = (r3 - 0.5) * 3 * ease;
        const alpha = 1 - t * t * (3 - 2 * t);
        if (alpha <= 0.01 || scale <= 0) continue;

        const cosine = Math.cos(rotation) * scale;
        const sine = Math.sin(rotation) * scale;
        context.setTransform(
          cosine * overlayDpr,
          sine * overlayDpr,
          -sine * overlayDpr,
          cosine * overlayDpr,
          cx * overlayDpr,
          cy * overlayDpr,
        );
        context.globalAlpha = alpha;
        const sourceX = col * burst.grain;
        const sourceY = row * burst.grain;
        const sourceW = Math.min(burst.grain, burst.w - sourceX);
        const sourceH = Math.min(burst.grain, burst.h - sourceY);
        if (sourceW <= 0 || sourceH <= 0) continue;
        context.drawImage(
          burst.source,
          sourceX * sourceDpr,
          sourceY * sourceDpr,
          sourceW * sourceDpr,
          sourceH * sourceDpr,
          -burst.grain / 2,
          -burst.grain / 2,
          burst.grain,
          burst.grain,
        );
      }
    }
  }

  context.setTransform(1, 0, 0, 1, 0, 0);
  context.globalAlpha = 1;
  if (bursts.length) frameId = requestAnimationFrame(frame);
  else {
    frameId = 0;
    context.clearRect(0, 0, overlay.width, overlay.height);
  }
}

export function dustDissolve(row: HTMLElement | null, options: DustOptions = {}): Promise<void> | null {
  if (!row || typeof window === "undefined") return null;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
  if (!row.isConnected) return null;

  const painted = paintRow(row);
  if (!painted) return null;

  const grain = Math.max(3, options.grain ?? 4);
  const cols = Math.max(1, Math.ceil(painted.w / grain));
  const rows = Math.max(1, Math.ceil(painted.h / grain));
  const seeds = new Float32Array(cols * rows * 4);
  for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();

  ensureOverlay();
  if (!overlay || !overlayContext) return null;

  const rect = row.getBoundingClientRect();
  const duration = Math.max(300, options.duration ?? 520);
  bursts.push({
    source: painted.source,
    x: rect.left,
    y: rect.top,
    w: painted.w,
    h: painted.h,
    grain,
    cols,
    rows,
    seeds,
    start: performance.now(),
    duration,
  });
  if (!frameId) frameId = requestAnimationFrame(frame);

  return new Promise((resolve) => window.setTimeout(resolve, duration * 0.65));
}

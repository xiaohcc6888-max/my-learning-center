"use client";

import { useEffect, useRef, useState } from "react";

const vertexShader = `
attribute vec2 a_position;
void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

// A light, screen-space interpretation of the sunlit water-caustic technique
// popularized by Subframe's Tidal caustics. It is intentionally softer and
// lighter than the reference so dashboard text and cards stay legible.
const fragmentShader = `
precision highp float;

uniform vec2 u_resolution;
uniform float u_time;
uniform vec3 u_top;
uniform vec3 u_bottom;
uniform vec3 u_light;
uniform vec3 u_shadow;

mat2 rotate(float a) {
  return mat2(cos(a), -sin(a), sin(a), cos(a));
}

float seed(vec2 p) {
  return fract(sin(dot(p, vec2(41.13, 289.71))) * 43758.5453);
}

void main() {
  vec2 uv = gl_FragCoord.xy / u_resolution;
  float aspect = u_resolution.x / max(u_resolution.y, 1.0);
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
  float t = u_time * 0.34;

  vec3 color = mix(u_bottom, u_top, smoothstep(0.02, 0.98, uv.y));
  float broad = sin(p.x * 2.3 + sin(p.y * 1.7 + t * 0.16) * 0.9 + t * 0.11) * 0.5 + 0.5;
  color = mix(color, u_shadow, 0.04 + broad * 0.05);

  vec2 q = p * 3.7;
  float caustic = 0.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    q += vec2(
      sin(q.y * 1.24 + t * 0.48 + fi * 1.9),
      cos(q.x * 1.41 - t * 0.40 + fi * 1.3)
    ) * 0.54;
    float ridge = sin(q.x * 2.0 + t * 0.31) + cos(q.y * 2.1 - t * 0.24);
    caustic += pow(max(0.0, 1.0 - abs(ridge) * 0.88), 10.0);
    q = rotate(0.68) * q * 1.06;
  }
  caustic = clamp(caustic * 0.48, 0.0, 1.0);

  float veil = smoothstep(0.0, 0.9, caustic);
  color += u_light * caustic * 0.16;
  color = mix(color, u_light, veil * 0.015);

  float halo = exp(-length((uv - vec2(0.78, 0.84)) * vec2(aspect, 1.0)) * 4.3);
  color += u_light * halo * 0.006;
  color += vec3((seed(gl_FragCoord.xy) - 0.5) * 0.008);

  gl_FragColor = vec4(color, 1.0);
}
`;

const palettes = {
  day: { top: "#d9edf3", bottom: "#9fcfdb", light: "#effffb", shadow: "#4e8799" },
  dusk: { top: "#dfe7f0", bottom: "#adc6d9", light: "#ffe8ce", shadow: "#6589a4" },
  night: { top: "#c8ddec", bottom: "#8fb6cf", light: "#e2f2ff", shadow: "#4e7a99" },
} as const;

function rgb(hex: string) {
  const value = Number.parseInt(hex.slice(1), 16);
  return [
    ((value >> 16) & 255) / 255,
    ((value >> 8) & 255) / 255,
    (value & 255) / 255,
  ] as const;
}

export default function OceanSurface({ hour }: { hour: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hourRef = useRef(hour);
  const redrawRef = useRef<() => void>(() => {});
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    hourRef.current = hour;
    redrawRef.current();
  }, [hour]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", {
      alpha: false,
      antialias: false,
      powerPreference: "low-power",
    });
    if (!gl) {
      const timer = window.setTimeout(() => setFailed(true), 0);
      return () => window.clearTimeout(timer);
    }

    const compile = (type: number, source: string) => {
      const shader = gl.createShader(type);
      if (!shader) return null;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
    };
    const vertex = compile(gl.VERTEX_SHADER, vertexShader);
    const fragment = compile(gl.FRAGMENT_SHADER, fragmentShader);
    const program = gl.createProgram();
    const buffer = gl.createBuffer();
    if (!vertex || !fragment || !program || !buffer) {
      if (vertex) gl.deleteShader(vertex);
      if (fragment) gl.deleteShader(fragment);
      gl.deleteProgram(program);
      gl.deleteBuffer(buffer);
      const timer = window.setTimeout(() => setFailed(true), 0);
      return () => window.clearTimeout(timer);
    }

    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
      gl.deleteProgram(program);
      gl.deleteBuffer(buffer);
      const timer = window.setTimeout(() => setFailed(true), 0);
      return () => window.clearTimeout(timer);
    }

    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW,
    );
    const position = gl.getAttribLocation(program, "a_position");
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

    const resolution = gl.getUniformLocation(program, "u_resolution");
    const time = gl.getUniformLocation(program, "u_time");
    const top = gl.getUniformLocation(program, "u_top");
    const bottom = gl.getUniformLocation(program, "u_bottom");
    const light = gl.getUniformLocation(program, "u_light");
    const shadow = gl.getUniformLocation(program, "u_shadow");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const mobile = window.matchMedia("(max-width: 760px)");

    let frame = 0;
    let last = 0;
    let elapsed = 2.4;
    let disposed = false;
    let contextLost = false;

    const draw = () => {
      if (!canvas.width || !canvas.height) return;
      const palette =
        hourRef.current >= 20 || hourRef.current < 6
          ? palettes.night
          : hourRef.current >= 17
            ? palettes.dusk
            : palettes.day;
      gl.uniform2f(resolution, canvas.width, canvas.height);
      gl.uniform1f(time, elapsed);
      gl.uniform3f(top, ...rgb(palette.top));
      gl.uniform3f(bottom, ...rgb(palette.bottom));
      gl.uniform3f(light, ...rgb(palette.light));
      gl.uniform3f(shadow, ...rgb(palette.shadow));
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      canvas.dataset.oceanReady = "true";
    };
    redrawRef.current = draw;

    const resize = () => {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height) return;
      const maxDpr = mobile.matches ? 1.25 : 1.5;
      const budget = Math.sqrt(2400000 / (width * height));
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr, budget);
      const nextWidth = Math.max(1, Math.round(width * dpr));
      const nextHeight = Math.max(1, Math.round(height * dpr));
      if (canvas.width !== nextWidth || canvas.height !== nextHeight) {
        canvas.width = nextWidth;
        canvas.height = nextHeight;
      }
      draw();
    };

    const loop = (now: number) => {
      if (disposed || contextLost || document.hidden || reduce.matches) {
        frame = 0;
        return;
      }
      if (last && now - last < (mobile.matches ? 40 : 33)) {
        frame = requestAnimationFrame(loop);
        return;
      }
      if (last) elapsed += Math.min((now - last) / 1000, 0.08);
      last = now;
      draw();
      frame = requestAnimationFrame(loop);
    };

    const start = () => {
      if (disposed || contextLost || document.hidden || reduce.matches || frame) return;
      last = 0;
      frame = requestAnimationFrame(loop);
    };

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);
    const onVisibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(frame);
        frame = 0;
      } else {
        start();
      }
    };
    const onMotion = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      draw();
      start();
    };
    const onContextLost = (event: Event) => {
      event.preventDefault();
      contextLost = true;
      cancelAnimationFrame(frame);
      frame = 0;
      setFailed(true);
    };

    document.addEventListener("visibilitychange", onVisibility);
    reduce.addEventListener("change", onMotion);
    canvas.addEventListener("webglcontextlost", onContextLost);
    resize();
    start();

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      reduce.removeEventListener("change", onMotion);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      redrawRef.current = () => {};
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
  }, []);

  return (
    <div
      data-ocean-scene
      className="absolute inset-0 overflow-hidden rounded-md"
      style={{ background: "linear-gradient(180deg, #d9edf3 0%, #9fcfdb 100%)" }}
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="缓慢流动的浅海光纹"
        className="absolute inset-0 block size-full"
      />
      {failed && (
        <div className="absolute inset-0 grid place-content-center bg-[#dcecf7] text-sm text-[#345d7c]">
          当前设备使用静态海面底色
        </div>
      )}
    </div>
  );
}

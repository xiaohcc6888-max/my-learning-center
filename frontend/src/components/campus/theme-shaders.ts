import type { Palette } from "@/context/scene-context";

/**
 * 共享 GLSL 顶点着色器（全屏 NDC 平面）
 */
export const SHARED_VERTEX_SHADER = /* glsl */ `
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

/**
 * 共享 GLSL 工具函数：低耗高性能 2D 噪声、旋转 fBm 流体与 4 路交互点击涟漪计算
 */
const GLSL_COMMON = /* glsl */ `
precision highp float;

uniform vec2 uResolution;
uniform float uTime;
uniform vec2 uMouse;
uniform vec2 uMouseVel;
uniform float uMouseActive;
uniform vec4 uRipple0;
uniform vec4 uRipple1;
uniform vec4 uRipple2;
uniform vec4 uRipple3;

mat2 rot2(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, -s, s, c);
}

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.54;
  mat2 m = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 3; i++) {
    v += a * vnoise(p);
    p = m * p * 2.02 + vec2(17.3, 9.2);
    a *= 0.48;
  }
  return v;
}

// 单个点击涟漪的波纹能量（x,y = UV，z = 触发时间，w = 强度）
float singleRipple(vec2 uv, float aspect, vec4 rp, float speed, float freq) {
  if (rp.w <= 0.001) return 0.0;
  float age = uTime - rp.z;
  if (age < 0.0 || age > 3.6) return 0.0;
  vec2 d = (uv - rp.xy) * vec2(aspect, 1.0);
  float dist = length(d);
  float waveFront = age * speed;
  float band = exp(-pow((dist - waveFront) * 14.0, 2.0));
  float ring = sin((dist - waveFront) * freq) * 0.5 + 0.5;
  float fade = (1.0 - smoothstep(0.0, 3.6, age)) * exp(-dist * 1.4);
  return band * (0.45 + 0.55 * ring) * fade * rp.w;
}

float totalRipples(vec2 uv, float aspect, float speed, float freq) {
  float r = 0.0;
  r += singleRipple(uv, aspect, uRipple0, speed, freq);
  r += singleRipple(uv, aspect, uRipple1, speed, freq);
  r += singleRipple(uv, aspect, uRipple2, speed, freq);
  r += singleRipple(uv, aspect, uRipple3, speed, freq);
  return clamp(r, 0.0, 1.4);
}
`;

/**
 * 1. 海洋蓝（ocean）：Three.js 流体浅海焦散 + 鼠标推水折射尾迹 + 点击水滴同心光涟漪
 */
const OCEAN_FRAGMENT = /* glsl */ `
${GLSL_COMMON}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
  float t = uTime * 0.68;

  // 自主水流与鼠标推水扰动：随时轻柔流动，指针经过处荡开微亮光纹
  vec2 mVec = (uv - uMouse) * vec2(aspect, 1.0);
  float mDist = length(mVec);
  float mWake = exp(-mDist * 4.2) * uMouseActive;
  vec2 flow = p * 3.15 + vec2(t * 0.14, sin(t * 0.35 + p.x * 2.0) * 0.08) + uMouseVel * mWake * 0.48 - mVec * mWake * 0.18;

  // 点击水滴同心涟漪（同时折射焦散坐标）
  float ripple = totalRipples(uv, aspect, 0.38, 42.0);
  flow += normalize(mVec + vec2(0.0001)) * ripple * 0.14;

  // 3 层旋转域扭曲（Domain-Warped）浅海焦散网
  float caustic = 0.0;
  vec2 q = flow;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    q += vec2(
      sin(q.y * 1.32 + t * 0.72 + fi * 2.1),
      cos(q.x * 1.44 - t * 0.58 + fi * 1.5)
    ) * 0.56;
    float ridge = sin(q.x * 2.05 + t * 0.42) + cos(q.y * 2.12 - t * 0.36);
    caustic += pow(max(0.0, 1.0 - abs(ridge) * 0.86), 8.0);
    q = rot2(0.64) * q * 1.08;
  }
  caustic = clamp(caustic * 0.34, 0.0, 1.0);

  // 柔和深浅海流丝带
  float current = fbm(p * 1.9 + vec2(t * 0.12, -t * 0.08));
  float shimmer = caustic * (0.55 + 0.45 * uv.y);

  vec3 aqua = mix(vec3(0.42, 0.84, 0.94), vec3(0.95, 1.0, 1.0), smoothstep(0.12, 0.82, shimmer));
  vec3 wakeGlow = vec3(0.90, 0.99, 1.0) * (mWake * 0.34 + ripple * 0.72);

  vec3 color = aqua * (0.42 + 0.58 * current) + wakeGlow;
  float alpha = clamp(shimmer * 0.58 + current * 0.14 + mWake * 0.24 + ripple * 0.54, 0.0, 0.78);

  gl_FragColor = vec4(color, alpha);
}
`;

/**
 * 2. 午后图册（books）：流动暖阳纱帘光波 + 柔和金色流体光晕 + 鼠标暖光漫射交互
 */
const BOOKS_FRAGMENT = /* glsl */ `
${GLSL_COMMON}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  vec2 p = uv * vec2(aspect, 1.0);
  float t = uTime * 0.44;

  // 模拟午后白纱窗帘随微风轻拂的斜向流光（持续自主摇曳）
  vec2 warp = vec2(
    fbm(p * 1.65 + vec2(t * 0.28, -t * 0.18)),
    fbm(p * 1.65 + vec2(-t * 0.22 + 4.2, t * 0.24))
  );
  float curtain = fbm(p * 2.2 + warp * 1.2 + vec2(t * 0.18, 0.0));

  // 斜射窗口暖光权重（左上向右下自然递减）
  float diag = clamp(1.18 - (uv.x * 0.68 + (1.0 - uv.y) * 0.52), 0.0, 1.0);
  float beamWave = sin((uv.x * 5.4 + (1.0 - uv.y) * 3.2) + warp.x * 3.6 - t * 1.15) * 0.5 + 0.5;
  float sunVeil = pow(beamWave, 2.0) * diag * (0.48 + 0.52 * curtain);

  // 鼠标移过时在书页上方投下柔和暖阳晕，点击泛起暖琥珀光环
  vec2 mVec = (uv - uMouse) * vec2(aspect, 1.0);
  float mGlow = exp(-length(mVec) * 3.6) * uMouseActive;
  float ripple = totalRipples(uv, aspect, 0.34, 30.0);

  vec3 warmGold = mix(vec3(0.99, 0.91, 0.76), vec3(1.0, 0.97, 0.89), curtain);
  vec3 color = warmGold + vec3(1.0, 0.94, 0.80) * (mGlow * 0.25 + ripple * 0.45);
  float alpha = clamp(sunVeil * 0.36 + curtain * diag * 0.13 + mGlow * 0.16 + ripple * 0.32, 0.0, 0.55);

  gl_FragColor = vec4(color, alpha);
}
`;

/**
 * 3. 星空（stars）：域扭曲深空星云流体 + 鼠标引力微光波纹 + 点击星芒脉冲
 */
const STARS_FRAGMENT = /* glsl */ `
${GLSL_COMMON}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
  float t = uTime * 0.34;

  // 鼠标引力柔光微扭曲
  vec2 mVec = (uv - uMouse) * vec2(aspect, 1.0);
  float mDist = length(mVec);
  float mField = exp(-mDist * 3.8) * uMouseActive;
  vec2 sp = p * 2.1 - mVec * mField * 0.16 + uMouseVel * mField * 0.25;

  // 双重域扭曲星云云气（午夜蓝 + 暮紫 + 淡银蓝）
  vec2 q = vec2(
    fbm(sp + vec2(t * 0.25, -t * 0.18)),
    fbm(sp + vec2(-t * 0.2 + 5.2, t * 0.24 + 1.3))
  );
  float nebula = fbm(sp * 1.25 + q * 1.35 + vec2(t * 0.1, 0.0));
  float filament = smoothstep(0.36, 0.84, nebula);

  // 点击星河光脉冲
  float ripple = totalRipples(uv, aspect, 0.42, 36.0);

  // 高空权重（避开底部暗山轮廓）
  float skyMask = smoothstep(0.12, 0.58, uv.y);

  vec3 indigo = vec3(0.24, 0.36, 0.72);
  vec3 violet = vec3(0.45, 0.34, 0.74);
  vec3 champagne = vec3(0.95, 0.92, 0.76);

  vec3 nebColor = mix(indigo, violet, smoothstep(0.25, 0.78, q.x));
  nebColor = mix(nebColor, champagne, pow(clamp(q.y, 0.0, 1.0), 3.0) * 0.38);

  vec3 color = nebColor * filament * skyMask + vec3(0.76, 0.86, 1.0) * (mField * 0.28 + ripple * 0.52);
  float alpha = clamp(filament * 0.34 * skyMask + mField * 0.22 + ripple * 0.42, 0.0, 0.66);

  gl_FragColor = vec4(color, alpha);
}
`;

/**
 * 4. 极光湖岸（aurora）：交互式 Three.js 丝绸极光幕布 + 鼠标拨动极光 + 湖面实时倒影涟漪
 */
const AURORA_FRAGMENT = /* glsl */ `
${GLSL_COMMON}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  float x = (uv.x - 0.5) * aspect;
  float shore = 0.28;
  float t = uTime * 0.86;

  // 鼠标横向位置轻柔牵引极光丝带摆动
  float mouseShift = (uMouse.x - 0.5) * 0.32 * uMouseActive;
  float ripple = totalRipples(uv, aspect, 0.36, 40.0);

  vec2 p = vec2(x, uv.y);
  float isWater = step(uv.y, shore);
  float waterDepth = max(shore - uv.y, 0.0);

  // 湖面区将天空镜像折叠，并叠加流动水波与点击涟漪扰动
  if (isWater > 0.5) {
    float wave = vnoise(vec2(x * (7.0 + waterDepth * 22.0) + t * 0.65, waterDepth * 52.0 - t * 1.4));
    p.x += (wave - 0.5) * (0.02 + 0.16 * waterDepth) + ripple * 0.05;
    p.y = shore + waterDepth * 1.65 + (wave - 0.5) * 0.035;
  }

  vec3 aurora = vec3(0.0);
  float density = 0.0;

  for (int i = 0; i < 3; i++) {
    float k = float(i);
    float px = p.x + 0.09 * sin(t * 0.28 + k * 1.4) + mouseShift * (0.65 + 0.25 * k);
    float bend = sin(3.3 * px + t * 0.26 + k * 1.1) + 0.42 * sin(6.8 * px - t * 0.21 + k * 2.0);
    float lip = 0.50 + 0.075 * k + 0.105 * bend + 0.055 * px;
    float h = p.y - lip;
    float ray = vnoise(vec2(px * 44.0 + 3.2 * bend, t * 0.36 + k * 3.1));
    float fold = 0.45 + 0.55 * vnoise(vec2(8.5 * px + t * 0.24, k + 7.2));
    float curtain = exp(-max(h, 0.0) * (7.5 + 4.2 * ray)) *
                    smoothstep(-0.055, 0.024, h) * fold * (0.35 + 0.65 * ray);

    vec3 ribbonColor = mix(
      vec3(0.18, 0.88, 0.68),
      vec3(0.56, 0.42, 0.88),
      smoothstep(0.02, 0.22, h + 0.04 * k)
    );
    // 叠加一抹冰青过渡色，让极光层次更灵动
    ribbonColor = mix(ribbonColor, vec3(0.28, 0.78, 0.92), 0.25 * sin(px * 2.4 + t * 0.3 + k));

    float weight = 0.72 - 0.14 * k;
    aurora += ribbonColor * curtain * weight;
    density += curtain * weight;
  }

  // 鼠标近处微光增亮与湖面点击涟漪光圈
  vec2 mVec = (uv - uMouse) * vec2(aspect, 1.0);
  float mAura = exp(-length(mVec) * 4.0) * uMouseActive;
  aurora += vec3(0.32, 0.92, 0.78) * (mAura * 0.18 + ripple * 0.58);

  // 湖面柔化与衰减
  if (isWater > 0.5) {
    aurora *= vec3(0.72, 0.90, 0.88) * (0.72 + ripple * 0.6);
    density *= 0.66;
  }

  float alpha = clamp(density * 0.66 + mAura * 0.14 + ripple * 0.45, 0.0, 0.78);
  gl_FragColor = vec4(aurora, alpha);
}
`;

/**
 * 5. 暮山流雾（mist）：Three.js 域扭曲水墨流云（Vanta Fog 流体升级版）+ 鼠标拨雾交互
 */
const MIST_FRAGMENT = /* glsl */ `
${GLSL_COMMON}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  vec2 st = vec2(uv.x * aspect * 1.45, uv.y * 1.95);
  float t = uTime * 0.38;

  // 鼠标拨雾交互：光标划过时轻柔推开与卷动山谷薄雾
  vec2 mVec = (uv - uMouse) * vec2(aspect, 1.0);
  float mDist = length(mVec);
  float mPush = exp(-mDist * 3.6) * uMouseActive;
  float ripple = totalRipples(uv, aspect, 0.32, 26.0);

  vec2 flowSt = st - vec2(t * 0.36, 0.0) + uMouseVel * mPush * 0.65 - mVec * mPush * 0.24;

  vec2 q = vec2(
    fbm(flowSt + vec2(0.0, 0.0)),
    fbm(flowSt + vec2(3.2, 1.7))
  );
  vec2 r = vec2(
    fbm(flowSt + 1.25 * q + vec2(1.7, 9.2) - vec2(t * 0.42, -t * 0.12)),
    fbm(flowSt + 1.25 * q + vec2(8.3, 2.8) - vec2(t * 0.26, t * 0.10))
  );
  float fog = fbm(flowSt + r * 1.15);

  // 雾带集中在山谷与山腰区间（底部到中上部自然淡出），保留天空通透
  float valleyBand = smoothstep(0.04, 0.24, uv.y) * (1.0 - smoothstep(0.58, 0.96, uv.y));
  float wisps = smoothstep(0.26, 0.82, fog) * (0.35 + 0.65 * valleyBand);

  // 暖杏暮霞 + 淡藕紫雾气配色
  vec3 warmMist = vec3(0.99, 0.93, 0.91);
  vec3 coolMist = vec3(0.86, 0.84, 0.92);
  vec3 tint = mix(coolMist, warmMist, smoothstep(0.25, 0.85, q.x + uv.y * 0.25));

  // 点击泛起水墨涟漪光雾
  tint += vec3(0.98, 0.95, 0.96) * ripple * 0.32;

  // 鼠标处轻微拨开雾气后边缘微微提亮，营造“伸手拂雾”质感
  float edgeBright = smoothstep(0.06, 0.28, mDist) * exp(-mDist * 3.2) * uMouseActive;
  float alpha = clamp(wisps * 0.46 * (1.0 - mPush * 0.28) + edgeBright * 0.14 + ripple * 0.28, 0.0, 0.56);

  gl_FragColor = vec4(tint, alpha);
}
`;

/**
 * 6. 卡其色（khaki）：极简静谧丝绸暖纸光流 + 鼠标轻柔漫射光晕 + 极微水纸涟漪
 */
const KHAKI_FRAGMENT = /* glsl */ `
${GLSL_COMMON}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  float aspect = uResolution.x / max(uResolution.y, 1.0);
  vec2 p = uv * vec2(aspect, 1.0);
  float t = uTime * 0.30;

  // 极缓慢、丝绒般的漫射纸面日光起伏
  vec2 q = vec2(
    fbm(p * 1.35 + vec2(t * 0.15, -t * 0.08)),
    fbm(p * 1.35 + vec2(-t * 0.11 + 2.8, t * 0.12))
  );
  float silk = fbm(p * 1.65 + q * 0.85);
  float wave = sin((p.x * 2.6 + p.y * 1.8) + silk * 3.0 - t * 0.55) * 0.5 + 0.5;

  // 鼠标轻柔滑过纸面的暖光触感 & 点击微弱暖晕
  vec2 mVec = (uv - uMouse) * vec2(aspect, 1.0);
  float mGlow = exp(-length(mVec) * 3.8) * uMouseActive;
  float ripple = totalRipples(uv, aspect, 0.28, 22.0);

  vec3 cream = mix(vec3(0.96, 0.93, 0.86), vec3(1.0, 0.98, 0.93), wave);
  vec3 color = cream + vec3(1.0, 0.97, 0.90) * (mGlow * 0.22 + ripple * 0.35);

  // 刻意保持低饱和、低对比，维护卡其主题独有的高级安静纸面感
  float alpha = clamp(silk * wave * 0.22 + mGlow * 0.15 + ripple * 0.24, 0.0, 0.38);

  gl_FragColor = vec4(color, alpha);
}
`;

export const THEME_FRAGMENT_SHADERS: Record<Palette, string> = {
  ocean: OCEAN_FRAGMENT,
  books: BOOKS_FRAGMENT,
  stars: STARS_FRAGMENT,
  aurora: AURORA_FRAGMENT,
  mist: MIST_FRAGMENT,
  khaki: KHAKI_FRAGMENT,
};

// 全部使用硬件直出标准 Alpha 合成（避免 CSS mix-blend-mode 触发每帧全屏离屏回读）
export const THEME_SHADER_BLEND: Record<Palette, string> = {
  ocean: "opacity-[0.82]",
  books: "opacity-[0.76]",
  stars: "opacity-[0.88]",
  aurora: "opacity-[0.88]",
  mist: "opacity-[0.82]",
  khaki: "opacity-[0.72]",
};

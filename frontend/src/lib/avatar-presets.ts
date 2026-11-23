/* ============================================================
 * 用户头像 —— 只保留 5 个预设：棕色插画、三张末位角色、杭师大校徽
 *  · id 存到 user.image 字段；未选/未知 id 按名字 hash 到其中一个
 *  · AI 专属头像仍保留独立 id，不出现在用户预设选择器
 * ============================================================ */

export interface UserAvatarPreset {
  /** 存库的 id；preset 对应 public 下的静态资源 */
  id: string;
  /** 图片 URL（public 下静态资源，直接 /user/x.ext 引用） */
  src: string;
  /** 文件扩展名，保留给需要按类型特殊处理的场景 */
  ext: "png" | "jpg" | "webp";
}

// ── 展示顺序：棕色的 #3，后面三张末位角色，最后是杭师大校徽 ──
export const USER_AVATAR_PRESETS: UserAvatarPreset[] = [
  { id: "3",  src: "/user/3.png",  ext: "png" },
  { id: "13", src: "/user/13.png", ext: "png" },
  { id: "14", src: "/user/14.png", ext: "png" },
  { id: "15", src: "/user/15.png", ext: "png" },
  { id: "17", src: "/campus/hznu-crest.jpg", ext: "jpg" },
];

/* 旧代码还在用的 AVATAR_PRESETS / AI_AVATAR 等兼容导出，
   语义和 USER_AVATAR_PRESETS 对齐，改完各组件后可删除。 */
export const AVATAR_PRESETS: UserAvatarPreset[] = USER_AVATAR_PRESETS;

/* AI 智能体（探索雨林 / 漫步雪林 / 云间漫游）用的头像，
   占一张独立 id "ai"，复用保留的 user/13.png 兜底。 */
export const AI_AVATAR_ID = "ai";
export const AI_AVATAR: UserAvatarPreset = {
  id: AI_AVATAR_ID,
  src: "/user/13.png",
  ext: "png",
};

/* 合法 id 白名单（给 API / form validate 用，包含 AI） */
export const VALID_AVATAR_IDS = new Set([
  ...USER_AVATAR_PRESETS.map((p) => p.id),
  AI_AVATAR_ID,
]);

/* ── 工具：按 id 查 preset（找不到返回 undefined） ── */
export function findAvatarPreset(id: string | null | undefined): UserAvatarPreset | undefined {
  if (!id) return undefined;
  if (id === AI_AVATAR_ID) return AI_AVATAR;
  return USER_AVATAR_PRESETS.find((p) => p.id === id);
}

/* ── 给任意"名字"映射到一张默认头像（hash，稳定且按用户分） ──
   · 替换掉旧的「渐变 + 首字母」fallback
   · 同名永远同图，刷新不会跳                           */
export function fallbackAvatar(name: string): { preset: UserAvatarPreset; initial: string } {
  const s = name || "?";
  let hash = 0;
  for (let i = 0; i < s.length; i++) hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  const preset = USER_AVATAR_PRESETS[hash % USER_AVATAR_PRESETS.length];
  return {
    preset,
    initial: s.charAt(0).toUpperCase(),
  };
}

/* ── 解析最终要显示的图片 URL：
   优先级  image(合法 preset id → src)
          image(已是 URL: /xxx http(s): data:)
          image(未知 preset id → hash fallback)
          image(null/空) → hash fallback
          ai 强制 → AI_AVATAR ──────────────────────── */
export function resolveAvatarSrc(input: {
  image: string | null | undefined;
  name: string;
  ai?: boolean;
}): { src: string; id: string } {
  const { image, name, ai = false } = input;
  if (ai) return { src: AI_AVATAR.src, id: AI_AVATAR.id };

  if (image) {
    if (image === AI_AVATAR_ID) return { src: AI_AVATAR.src, id: AI_AVATAR.id };
    const preset = findAvatarPreset(image);
    if (preset) return { src: preset.src, id: preset.id };
    // 已经是 http(s): / 开头 或 data: 的图片 URL
    if (/^(https?:|\/|data:)/i.test(image)) return { src: image, id: "url" };
  }

  // 未知/空 → 按名字 hash 回落到当前 5 张预设中一张
  const { preset } = fallbackAvatar(name);
  return { src: preset.src, id: preset.id };
}

---
name: 我的学习中心
description: Summer Checkin 参考的雪境／云端双场景校园学习工作台
---

## Overview

用户已指定以 [Summer Checkin](https://github.com/gdut4140/summer-checkin) 和 [summer-checkin-ui-skill](https://github.com/gdut4140/summer-checkin-ui-skill) 为视觉参考，采用深色照片背景、半透明玻璃面板及“雪境／云端”切换。本规范替换原暖白纸面设计，后续界面沿用当前双场景体系。

实现依据为 `frontend/src/scenes.css`、`frontend/src/App.vue`、`frontend/src/main.js`；入口仅导入 `scenes.css`，旧 `style.css` 已删除。产品与素材约束见 `PRODUCT.md`、`THIRD_PARTY.md`。以下记录源码现状，不表示完成浏览器或无障碍验收。

## Colors

下表为完整 CSS 自定义属性值；雪境使用 `:root` 默认值，云端由 `:root[data-scene="cloud"]` 覆盖，未覆盖值继承默认。两者均使用 `color-scheme: dark`；云端是暖调深色场景。

| Token | 雪境 `snow` | 云端 `cloud` |
| --- | --- | --- |
| `--theme-bg` | `#0a1118` | `#13110f` |
| `--theme-bg2` | `#101a25` | `#1b1815` |
| `--theme-surface` | `rgba(24, 34, 46, 0.72)` | `rgba(40, 36, 31, 0.72)` |
| `--theme-surface2` | `rgba(17, 25, 35, 0.88)` | `rgba(29, 26, 22, 0.88)` |
| `--theme-glass` | `rgba(14, 21, 30, 0.86)` | `rgba(24, 21, 18, 0.86)` |
| `--theme-primary` | `#d4e2f0` | `#e0d4b8` |
| `--theme-primary-fg` | `#182430` | `#191512` |
| `--theme-fg` | `#e8edf3` | `#edeae5` |
| `--theme-fg2` | `#c0ccd8` | `#cbc5bc` |
| `--theme-muted` | `rgba(255, 255, 255, 0.06)` | `rgba(255, 255, 255, 0.06)` |
| `--theme-muted-fg` | `#a7b4c1` | `#b0aba2` |
| `--theme-border` | `rgba(255, 255, 255, 0.1)` | `rgba(255, 255, 255, 0.1)` |
| `--theme-border2` | `rgba(255, 255, 255, 0.17)` | `rgba(255, 255, 255, 0.17)` |
| `--theme-accent` | `rgba(186, 202, 220, 0.12)` | `rgba(224, 212, 184, 0.12)` |
| `--theme-destructive` | `#ff9a8e` | `#ff9c8f` |
| `--theme-ring` | `rgba(212, 226, 240, 0.5)` | `rgba(224, 212, 184, 0.5)` |
| `--shadow` | `rgba(0, 0, 0, 0.4)` | `rgba(0, 0, 0, 0.4)` |
| `--shine` | `rgba(255, 255, 255, 0.06)` | `rgba(255, 255, 255, 0.06)` |

`primary` 用于主按钮、链接、选中导航、计时和统计柱条；`primary-fg` 是主色表面文字。`fg`、`fg2`、`muted-fg` 分别用于正文、次级正文及辅助说明。`surface` 用于内容面板，`surface2` 用于登录与编辑面板，`glass` 用于侧栏、字段及主题切换器。错误背景为 `color-mix(in srgb, var(--theme-destructive) 10%, var(--theme-bg))`，成功提示使用 `accent` 背景与 `primary` 文字。

## Typography

全局字体栈为 `"Microsoft YaHei", "PingFang SC", "Noto Sans CJK SC", "Source Han Sans SC", sans-serif`，根字号 `14px`、行高 `1.75`；表单继承字体，不加载网络字体。页面标题 `28px/600/1.4`，二级标题 `20px/600/1.5`，三级标题 `14px/600`，辅助文字 `12px`。分区标题另用 `17px`，欢迎标题 `25px/500/1.6`。

专注计时为 `76px/300/1.5`，移动端 `49px`，计时与课程时间使用 `tabular-nums`。登录故事标题为 `48px/500/1.5`，在 1100px、700px 断点依次为 `38px`、`30px`。衬线仅用于品牌字标及场景大字（`"Noto Serif CJK SC", "SimSun", serif`，`56px/300/1.5`），不是通用标题字体。

## Layout

桌面固定左侧栏宽 `232px`、内边距 `32px 20px`；内容左距 `232px`、宽 `calc(100% - 232px)`、最大宽 `1600px`，内边距 `39px 44px 60px`。七个图标文字导航入口保持原顺序；今日课程与待办为两列、间距 `28px`，表单两列、间距 `20px`。登录布局为 `1.1fr 1fr`，容器最大宽 `1300px`，表单最大宽 `430px`。

| 条件 | 当前实现 |
| --- | --- |
| 宽度 ≥1600px | 内容左右内边距改为 `64px`。 |
| 宽度 ≤1100px | 侧栏宽 `195px`、内边距 `28px 14px`；内容相应左距与宽度，内边距 `32px 28px`。欢迎区单列并隐藏场景大字，隐藏页头旁注；今日两列间距 `20px`，汇总允许换行。 |
| 宽度 ≤700px | 侧栏进入顶部文档流，满宽、内边距 `20px 16px 0`。导航为 `repeat(4, minmax(0, 1fr))` 四列网格、间距 `5px`，七入口自然分成两行；按钮图标在文字上方，最小高度 `56px`。内容无左距，内边距 `26px 18px 44px`。 |
| 宽度 ≤700px | 今日区域、表单与专注字段单列，登录上下堆叠；汇总与发送区纵向排列。页面标题 `25px`，欢迎标题 `21px`。课表保持七列、每列 `145px`，区域内横向滚动。 |

两个 max-width 断点规则在移动端叠加；桌面课表为 `repeat(7, minmax(130px, 1fr))` 并支持内部横向滚动。

## Elevation & Depth

非封面页面使用固定全屏 `.scenic-backdrop`（`z-index: -1`、不接收指针事件）。照片为本地 `/campus/building.jpg`，来自用户既有封面 HTML 内嵌的同一张校园实景图；不另找网络图片。背景为居中 cover 照片叠加 180° 渐变：`theme-bg` 与透明色按 `88%` 混合起始、在 `40%` 位置按 `76%` 混合，末端为纯 `theme-bg`。

背景渐变实际读取注册为 `<color>` 的 `--backdrop-base`，其目标来自 `--theme-bg`，以 380ms 进行颜色插值；欢迎和专注面板的径向光照使用同样注册的 `--panel-light`。不能只对 `background-color` 声明过渡来替代渐变内部颜色插值。主题切换期间短暂设置 `scene-transition`，按钮与输入框的主题颜色统一为 380ms，常规 hover/按压保持 180ms。

玻璃表面搭配 `1px` 主题边框：侧栏模糊 `22px` 并饱和度 `120%`，登录与封面入口模糊 `22px`，主题切换器 `18px`，今日面板 `12px`。内高光为 `0 1px 0 var(--shine) inset`；欢迎区投影 `0 12px 28px -20px var(--shadow)`，登录面板 `0 20px 50px -25px var(--shadow)`，封面入口 `0 12px 35px -12px var(--shadow)`。欢迎与专注面板另叠加 `theme-accent` 径向渐变。

## Shapes

按钮、字段、提示条使用 `8px` 圆角；欢迎、今日面板、编辑器与课表为 `10px`；登录、专注和封面入口为 `12px`。主题切换器外壳 `24px`、内部按钮 `20px`；欢迎与封面主按钮 `24px`。列表继续用细分隔线，任务完成同时显示选中复选框和标题删除线。

## Components

- **主题切换：** 非封面时显示“雪境／云端”分段按钮，容器 `role="group"`、`aria-label="界面主题"`；每个按钮用布尔 `aria-pressed` 表示选择，选中态为 `primary` 底、`primary-fg` 字。默认读取 `localStorage["learning-scene"]`，仅 `cloud` 恢复云端，其余值回退 `snow`。立即执行的 watcher 更新根元素 `data-scene`、存储偏好和 `meta[name="theme-color"]`（雪境 `#0a1118`、云端 `#13110f`），不触发 AI 调用。
- **切换器位置：** 桌面 `position: fixed`，右上各 `24px`，`z-index: 30`，内边距 `4px`、间距 `3px`；按钮最小高 `29px`、内边距 `3px 14px`、字号 `12px`。≤700px 明确改为 `position: absolute`，上 `18px`、右 `15px`，内边距 `3px`；按钮最小高 `27px`、内边距 `2px 10px`、字号 `11px`，不随滚动保持固定。
- **按钮交互：** 普通按钮最小高 `36px`、内边距 `7px 15px`，`muted` 底、`fg2` 字、`border2` 边框；hover 改为 `accent` 底、`fg` 字、`ring` 边框。主按钮为 `primary` 底、`primary-fg` 字、字重 `600`，hover 背景为 `color-mix(in srgb, var(--theme-primary) 88%, var(--theme-bg))`。通用按压为 `translateY(1px)`；欢迎与封面主按钮按压覆盖为 `scale(0.95)`，桌面最小高 `42px`、内边距 `9px 23px`。按钮背景、文字、边框、变换及投影过渡均为 `0.18s`。禁用态透明度 `0.5`、`pointer-events: none`。文字按钮无底无边框，hover 加下划线。
- **字段与导航：** 字段最小高 `40px`、内边距 `9px 12px`，`glass` 底、`fg` 字、`border2` 边框；复选框为 `18px`，使用 `primary` 强调色。按钮、链接及字段的 `focus-visible` 为 `3px solid var(--theme-ring)`，外偏移 `3px`。桌面导航最小高 `45px`，选中态为 `accent` 底、`primary` 字、`border2` 边框，配合 `aria-current="page"`。
- **反馈与业务边界：** 错误用 `role="alert"`，加载及成功用 `role="status"`，对话容器 `aria-live="polite"`。空状态提供下一步文字；AI 未配置时如实提示并禁用发送，附带待办需用户勾选，回答转任务先形成可编辑草稿。
- **动态与减少动态：** 主要表面颜色过渡为 `0.38s cubic-bezier(0.4, 0, 0.2, 1)`；编辑器 `panel-in 0.2s ease-out`，从 `translateX(10px)` 到 `0`。`prefers-reduced-motion: reduce` 时滚动行为为 `auto`，所有元素及伪元素过渡、动画时长覆盖为 `0.01ms !important`，动画次数为 `1 !important`；按压 transform 规则仍存在。外层 CSS 不控制 iframe 内动画。
- **校园封面：** 保留 `/campus/cover.html` 全屏 iframe 与底部玻璃入口，入口距底 `30px`（移动端 `18px`）；进入后卸载 iframe，以 `sessionStorage` 记录已进入状态，允许重新打开。主题切换器与照片背景仅在退出封面后显示。

## Do's and Don'ts

- **Do** 使用语义主题变量，让雪境与云端覆盖同一组件；沿用中文系统字体、玻璃层次、图标文字导航及明确交互状态。
- **Do** 保留用户校园照片、动态封面及原始许可；设计参考与素材说明以 `THIRD_PARTY.md` 为准，不宣称参考规范为原创。
- **Don't** 恢复旧暖白底、墨绿操作色或通用衬线标题，也不要将云端写成浅色主题。
- **Don't** 把移动端主题切换器写成固定定位、把导航写成横向滚动，或宣称所有控件均有 44px 触控区。
- **Don't** 联网换图、补造学习数据、推断未来 AI 型号，或把源码记录表述为已完成运行验收。

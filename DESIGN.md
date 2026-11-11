---
name: 我的学习中心
description: 暖白纸面、墨绿操作色的校园学习手册
colors:
  ink: "#234b40"
  text: "#243c35"
  muted: "#647269"
  background: "#f8f7f2"
  paper: "#fffefa"
  line: "#dce1d8"
  soft: "#eaf0e9"
  sidebar: "#edf0e7"
  nav-selected: "#d7e2d1"
  nav-selected-text: "#143d2e"
  button-border: "#c7d1c7"
  button-hover: "#e6ece3"
  primary-hover: "#17382f"
  white: "#fff"
  field-border: "#bdcabc"
  focus-ring: "#a57831"
  editor: "#edf1e7"
  focus-stage: "#ecf0e5"
  error-text: "#8b3124"
  error-background: "#fbebe4"
  notice-text: "#2c513c"
  notice-background: "#e7efdf"
  chart-bar: "#6d8d6e"
typography:
  headline:
    fontFamily: '"Noto Serif CJK SC", "Source Han Serif SC", "SimSun", serif'
    fontSize: "34px"
    fontWeight: 600
    lineHeight: 1.3
  section:
    fontFamily: '"Noto Serif CJK SC", "Source Han Serif SC", "SimSun", serif'
    fontSize: "23px"
    fontWeight: 600
    lineHeight: 1.4
  body:
    fontFamily: '"Microsoft YaHei", "PingFang SC", sans-serif'
    lineHeight: 1.6
  label:
    fontSize: "14px"
  small:
    fontSize: "12px"
  timer:
    fontSize: "clamp(48px, 7vw, 88px)"
    fontWeight: 300
    lineHeight: 1.4
    letterSpacing: "2px"
rounded:
  field: "6px"
  button: "7px"
  grid: "8px"
  editor: "10px"
  stage: "12px"
spacing:
  compact: "12px"
  item: "20px"
  section: "24px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.white}"
    rounded: "{rounded.button}"
    padding: "9px 17px"
  button-primary-hover:
    backgroundColor: "{colors.primary-hover}"
  field:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.text}"
    rounded: "{rounded.field}"
    padding: "11px 12px"
---

## Overview

**Creative North Star: "校园学习手册"**

暖白纸面、墨绿色操作、衬线标题和细分隔线构成现有界面。内容以列表、记录行和表格式周课表组织，优先呈现今天的课程与待办；不把普通记录包装成装饰性卡片。方向沿用既有约定，本次仅记录实现。

**Key Characteristics:**

- 中文正文与清楚的文字操作，较疏朗的行间距。
- 扁平纸面、浅绿功能区域、低强度边框。
- 工作台为 Operate；校园动态封面为 Experience，建筑素材主导画面。

依据：PRODUCT.md、frontend/src/App.vue、frontend/src/style.css。以下描述为源码现状，不代表已完成浏览器、辅助技术或后端行为验收。

## Colors

主色 ink 用于操作、链接与强调；primary-hover 用于主按钮悬停。暖白 background 是页面底色，paper 用于输入框与课表；text 是正文，muted 是日期、说明和空状态，line 是内容分隔线。

sidebar 与 nav-selected 区分导航和当前位置；editor、focus-stage 用于编辑与专注区域。错误和成功提示分别采用 error、notice 配色并附文字；focus-ring 为独立的赭色键盘焦点。chart-bar 用于专注分钟柱图。soft 已声明为 CSS 变量，当前没有引用。

## Typography

标题使用上述本机中文衬线字体栈；正文使用系统中文无衬线字体栈。源码未加载网络字体，实际字形取决于设备。正文根字号未显式指定，继承浏览器默认值；表单控件继承字体。

- 页面标题、分区标题对应 headline、section；移动端页面标题缩为（28px）。列表三级标题为（16px），任务标题为（15px、500）。
- 正文型笔记和对话为（14px），行高分别为（1.9）与（1.95）；对话正文最大行长为（75ch）。辅助说明多为（12–14px）。
- 专注计时用 timer，课程时间和计时采用等宽数字（tabular-nums）。周课表列标题改用正文族（14px），不是衬线标题。
- 登录故事标题使用（clamp(34px, 4vw, 60px)），在两个断点分别覆盖为（40px）和（31px）。

## Layout

桌面工作台由固定左侧栏（235px）与右侧内容构成。内容左边距与侧栏等宽，最大宽度（1600px），内边距为（43px clamp(24px, 4.5vw, 76px) 70px）。标题区带底部分隔线；今日课程和待办为等宽两列，间距（50px）。

常见列表行垂直留白约（18–25px），表单网格为两列、间距（20px）。课表是 CSS Grid 的七列 section/article，视觉上呈表格，并非 HTML table；各列至少（130px），区域内部横向滚动。登录页为（1.1fr 1fr）双栏，表单最大宽度（460px）。

| 条件 | 已实现布局变化 |
| --- | --- |
| 宽度 ≤1000px | 侧栏缩为 195px；内容内边距 30px 25px；今日两列间距 25px；每日汇总可换行。 |
| 宽度 ≤700px | 侧栏转为文档流顶部区域；导航横向滚动，无折叠菜单；内容满宽，内边距 27px 20px 50px。今日区域、编辑表单和专注字段改为单列。 |
| 宽度 ≤700px | 隐藏品牌副标题、页头旁注和登录故事尾注；登录页上下堆叠；专注记录日期独占后续一行；对话发送区纵向排列；课表仍为七列，每列 150px 并横向滚动。 |

这两个 max-width 规则在 700px 以下叠加。长任务标题、笔记和对话使用自动断行；笔记与对话保留正文换行。

## Elevation & Depth

主体依靠底色差异和（1px）分隔线建立层级，列表、编辑区和专注区没有投影。唯一现有投影用于封面入口面板（0 8px 35px #182b2322），使入口从动画背景中浮出。

## Shapes

使用轻圆角矩形：输入框与反馈条为 field 圆角，按钮为 button，课表、用户消息等为 grid，编辑区为 editor，专注区和封面入口为 stage。品牌“学”字标记与柱条顶部使用小圆角（3px），未结束专注标记为圆点。保留列表行与分隔线的连续阅读结构。

## Components

- **按钮与状态：** 普通按钮透明底、细边框；主按钮为墨绿底白字；文字按钮无边框，悬停加下划线。背景过渡为（0.15s）；禁用按钮透明度为（0.5），鼠标样式为 not-allowed。行操作最小高度为（32px），不宣称所有操作都有 44px 触控区。
- **字段与键盘焦点：** 输入框、下拉框、文本域满宽，最小高度（44px）；文本域允许纵向调整。普通表单用包裹式可见 label；笔记搜索与 AI 提问用 sr-only 标签；任务复选框有包含任务名的 aria-label。复选框为（19px），采用墨绿强调色。按钮、链接及字段的 focus-visible 为（3px）赭色实线，外偏移（3px）。保留原生 required、长度约束及账号自动填充属性。
- **导航：** 七个文字入口切换工作台内容，选中项浅绿底、深绿粗体并设置 aria-current="page"；nav 有“学习功能”标签。专注存在未结束记录时显示赭色圆点并提供文字标签，暂停也属于未结束。移动端保持同一入口顺序。
- **日期与今日内容：** 页头日期按 Asia/Shanghai 格式化；每秒更新时钟，今日课程按北京时间星期筛选并按开始时间排序。北京时间日期键变化且已登录时，经统一操作函数请求重载数据；若当时 busy，函数会直接返回，没有专门跨日重试。待办区展示全部未完成任务中的前五项，并非只筛选今日截止任务。专注历史时间使用浏览器本地时区格式化，与页头的固定北京时间不同。
- **专注：** 无未结束记录时，显示“这次学习什么？”学科输入和可选关联任务；前者提供课程名 datalist，后者仅列未完成任务。字段区最大宽度（480px）、两列间距（18px）；开始后隐藏字段，显示学科与暂停/继续、结束并保存操作。计时格式为 HH:MM:SS；前端显示限制每段连续计时增量最多四小时。页面提示刷新后可继续；最近记录仅显示已结束条目，最多十五项。
- **反馈与空状态：** 加载与成功反馈使用 role="status"，错误使用 role="alert"；对话容器 aria-live="polite"。请求期间相关按钮禁用或更新文案，AI 输入在发送时禁用；并非所有编辑入口都被全局禁用。删除记录、清空对话使用浏览器原生 confirm。空状态以具体文字解释下一步，不填充演示记录。任务完成同时体现为复选框选中与标题删除线。
- **统计与 AI：** 七日柱图显示日期、分钟数和单位，并以 role="img"、聚合 aria-label 提供文字数值。AI 未配置时显示配置说明并禁用发送；附带未完成任务默认不勾选，标签说明会发送给模型服务。回答转任务先打开可编辑草稿，确认保存才加入列表。
- **校园封面：** 固定全屏 iframe 加底部居中入口面板；iframe 指向 /campus/cover.html，标题为“杭师大行政楼动态封面”。入口无需等待动画，退出封面时 v-if 移除 iframe。sessionStorage 记录已进入状态；登录页和侧栏均可重新打开封面。面板距底（32px），移动端（18px），最大宽度为视口减（28px）。
- **减少动态：** prefers-reduced-motion: reduce 时，当前样式表禁用过渡并恢复自动滚动行为；这不证明 iframe 内的动画也会停止。未实现自动焦点转移或计时器逐秒播报，不把这些写成既有能力。

## Do's and Don'ts

- **Do** 沿用暖白、墨绿、衬线标题与中文系统正文，新增普通记录复用分隔线列表。
- **Do** 保留原生字段、文字标签、清晰焦点、可读反馈和表内横向滚动。
- **Do** 区分北京时间的今日逻辑与浏览器本地历史时间，说明统计与未结束专注的关系。
- **Don't** 用装饰性卡片替换现有列表，或为这个已固定方向引入另一套视觉语言。
- **Don't** 把空状态、AI 未配置或尚未保存的草稿写成真实成果；不宣称已通过完整无障碍验收。
- **Don't** 阻挡封面入口等待动画结束，或离开封面后继续保留 iframe。

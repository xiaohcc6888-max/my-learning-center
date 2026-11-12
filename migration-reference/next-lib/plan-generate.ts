// 按内置标准模板，用模型一次性生成计划 Markdown 文档
import { completionsWithFallback } from "@/lib/model-pool";

export const PLAN_TEMPLATE = `# {计划名称}

## 目标
写清楚最终要达到的结果，尽量具体、可检查。

## 计划说明
写清楚学习周期、每天大致投入时间和整体节奏。

## 学习指导
按阶段说明每个阶段学什么、怎么学、完成标准是什么。

## 任务安排
- [ ] 任务一：写成具体、可执行、可以打勾的任务
- [ ] 任务二：写清楚完成标准`;

export interface PlanGenerateInput {
  name: string;
  goal: string;
  /** 周期（周），可选 */
  weeks?: number;
  /** 每天可投入小时，可选 */
  hoursPerDay?: number;
  /** 相关课程/教材，可选 */
  courses?: string;
  /** 额外说明，可选 */
  notes?: string;
}

const SYSTEM_PROMPT = `你是个人学习计划规划助手。根据用户提供的信息，严格按照下面的 Markdown 模板生成一份完整、可执行的学习计划。

模板结构（必须保留这些二级标题，顺序不可改）：
# 计划名称

## 目标
## 计划说明
## 学习指导
## 任务安排

要求：
1. 「目标」写成可检查的结果，不要空话。
2. 「计划说明」包含周期、每天投入时间、整体节奏。
3. 「学习指导」按 2–4 个阶段展开，每阶段写学什么、怎么学、完成标准。
4. 「任务安排」用平铺的 Markdown 任务列表：- [ ] 任务描述
5. 任务 5–20 个，每个任务只做一件事，可执行、可打勾。
6. 不要虚构用户没提供的考试日期、教材名或课程名；用户给了就用，没给就写通用表述。
7. 只输出 Markdown 正文，不要用 \`\`\` 代码块包裹，不要额外解释。`;

function buildUserPrompt(input: PlanGenerateInput): string {
  const parts = [
    `计划名称：${input.name}`,
    `学习目标：${input.goal}`,
  ];
  if (input.weeks && input.weeks > 0) parts.push(`计划周期：${input.weeks} 周`);
  if (input.hoursPerDay && input.hoursPerDay > 0) parts.push(`每天可投入：约 ${input.hoursPerDay} 小时`);
  if (input.courses?.trim()) parts.push(`相关课程/教材：${input.courses.trim()}`);
  if (input.notes?.trim()) parts.push(`补充说明：${input.notes.trim()}`);
  parts.push("", "请按模板输出完整计划 Markdown。");
  return parts.join("\n");
}

function stripFence(text: string): string {
  return text
    .replace(/^```(?:markdown|md)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

/** 调模型生成标准计划文档；失败时抛错，由调用方处理 */
export async function generatePlanDocument(input: PlanGenerateInput): Promise<string> {
  const { data } = await completionsWithFallback("high", (entry, client, extraBody) =>
    client.chat.completions.create({
      model: entry.modelName,
      temperature: 0.4,
      max_tokens: 2500,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: buildUserPrompt(input) },
      ],
      ...extraBody,
    })
  );

  const content = data.choices?.[0]?.message?.content;
  if (!content || content.trim().length < 40) {
    throw new Error("AI 生成内容过短，请重试");
  }
  let doc = stripFence(content);
  // 确保标题是用户给的计划名
  if (!doc.startsWith("# ")) {
    doc = `# ${input.name}\n\n${doc}`;
  }
  // 确保有任务安排段
  if (!/^##\s*任务安排/m.test(doc)) {
    doc += "\n\n## 任务安排\n- [ ] 完成计划中的主要学习任务\n";
  }
  return doc;
}

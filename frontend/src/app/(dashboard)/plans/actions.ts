"use server";
import { backendFetch } from "@/lib/backend";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/types";
import type { PlanGenerateInput } from "@/contracts/plan-generate";

export async function createBlankPlan(): Promise<ActionResult<{planId:string}>> {
  try { const {plan}=await backendFetch<{plan:{id:string}}>("/plans","POST",{name:"未命名计划"}); return {success:true,data:{planId:plan.id}}; }
  catch(error) { return {success:false,error:error instanceof Error?error.message:"创建计划失败"}; }
}
export async function createPlanWithAI(input:PlanGenerateInput): Promise<ActionResult<{planId:string}>> {
  try { const {plan}=await backendFetch<{plan:{id:string}}>("/plans/ai","POST",input); revalidatePath("/plans"); return {success:true,data:{planId:plan.id}}; }
  catch(error) { return {success:false,error:error instanceof Error?error.message:"AI 计划暂不可用"}; }
}
export async function createPlan(form:FormData): Promise<ActionResult> {
  try { await backendFetch("/plans","POST",Object.fromEntries(form)); revalidatePath("/plans"); return {success:true}; }
  catch(error) { return {success:false,error:error instanceof Error?error.message:"创建计划失败"}; }
}
export async function updatePlan(id:string,form:FormData): Promise<ActionResult> {
  try { await backendFetch(`/plans/${encodeURIComponent(id)}`,"PATCH",Object.fromEntries(form)); revalidatePath("/plans"); return {success:true}; }
  catch(error) { return {success:false,error:error instanceof Error?error.message:"更新计划失败"}; }
}
export async function deletePlan(id:string): Promise<ActionResult> {
  try { await backendFetch(`/plans/${encodeURIComponent(id)}`,"DELETE"); revalidatePath("/plans"); return {success:true}; }
  catch(error) { return {success:false,error:error instanceof Error?error.message:"删除计划失败"}; }
}

"use server";
import { backendFetch } from "@/lib/backend";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/types";

export async function updateProfile(form:FormData): Promise<ActionResult> {
  try { await backendFetch("/user/profile","PATCH",Object.fromEntries(form)); revalidatePath("/profile"); return {success:true}; }
  catch(error) { return {success:false,error:error instanceof Error?error.message:"更新资料失败"}; }
}
export async function changePassword(form:FormData): Promise<ActionResult> {
  try { await backendFetch("/auth/change-password","POST",Object.fromEntries(form)); await backendFetch("/auth/sign-out","POST"); return {success:true}; }
  catch(error) { return {success:false,error:error instanceof Error?error.message:"修改密码失败"}; }
}

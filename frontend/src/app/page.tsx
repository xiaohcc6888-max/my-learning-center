import type { Metadata } from "next";
import { CampusWelcome } from "@/components/campus/campus-welcome";

export const metadata: Metadata = {
  title: "我的学习空间 · 杭师大校园封面",
  description: "以杭州师范大学行政楼为起点，进入自己的课程、计划、资料与专注空间。",
};

export default function CampusCover() {
  return <CampusWelcome />;
}

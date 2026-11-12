import { requireAuth } from "@/lib/auth-utils";
import { backendFetch } from "@/lib/backend";
import type { CourseSchedule } from "@/types/models";
import { ScheduleClient } from "./schedule-client";

export default async function SchedulePage() {
  const user = await requireAuth();
  const { courses } = await backendFetch<{ courses: CourseSchedule[] }>("/schedule");
  return <ScheduleClient initialCourses={courses} />;
}

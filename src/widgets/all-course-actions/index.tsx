"use client";
import { CourseAction } from "@/src/features/course-action";
import { QuerySearch } from "@/src/features/search";

export const AllCoursesActions = () => (
  <div className="flex w-full min-w-0 flex-wrap items-center justify-end gap-4 [&>div]:flex-[1_1_9rem] [&>button]:shrink-0">
    <QuerySearch />
    <CourseAction.Add />
  </div>
);

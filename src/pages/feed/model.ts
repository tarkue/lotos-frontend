import { RoleType } from "@/src/shared/api/exports";
import type { Course, Post, Filters } from "./api";
export type Action =
  | { mode: "create" }
  | { mode: "edit" | "delete"; post: Post };

export function matchesAudience(post: Post, filters: Filters) {
  return (
    (!filters.audience || filters.audience === post.audience) &&
    (!filters.course_id || filters.course_id === post.course_id)
  );
}

export function canManagePost(role: RoleType, post: Post, courses: Course[]) {
  return (
    role === RoleType.ADMIN ||
    (role === RoleType.TEACHER &&
      post.audience === "course" &&
      courses.some((course) => course.id === post.course_id))
  );
}

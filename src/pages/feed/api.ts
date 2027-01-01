import { api } from "@/src/shared/api";
import { RoleType } from "@/src/shared/api/exports";

export interface Course {
  id: number;
  title: string;
}
export type Audience = "global" | "course";
export type Target =
  { audience: "global" } | { audience: "course"; course_id: number };
type Content = { title: string; body: string };
export interface Post extends Content {
  id: number;
  audience: Audience;
  course_id: number | null;
  author_id: number | null;
  author_name: string | null;
  published_at: string;
  updated_at: string;
  created_at: string;
}
export interface Filters {
  page: number;
  q?: string;
  audience?: Audience;
  course_id?: number;
}
export const postsClient = {
  list: (params: Filters, signal: AbortSignal) =>
    api.request<{ posts: Post[]; total_pages: number; total: number }>({
      url: "/posts/",
      params,
      signal,
    }),
  create: (data: Content & Target) =>
    api.request<Post>({ url: "/posts/", method: "POST", data }),
  edit: (id: number, data: Content) =>
    api.request<Post>({ url: "/posts/" + id, method: "PATCH", data }),
  remove: (id: number) =>
    api.request<{ message: string }>({ url: "/posts/" + id, method: "DELETE" }),
  async courses(role: RoleType, signal: AbortSignal) {
    const url =
      role === RoleType.TEACHER
        ? "/teacher/courses"
        : role === RoleType.ADMIN
          ? "/students/courses"
          : "/students/my-courses";
    const courses: Course[] = [];
    for (let page = 1; ; page++) {
      const result = await api.request<{
        courses: Course[];
        total_pages: number;
      }>({ url, params: { page, page_size: 100 }, signal });
      courses.push(...result.courses);
      if (page >= result.total_pages) return courses;
    }
  },
};

export type FeedSource = typeof postsClient;

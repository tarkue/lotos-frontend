import type { RoleType } from "@/src/shared/api/exports";
import { ApplicationStatus } from "@/src/shared/api/enum/application-status.enum";
import { Module } from "../../module";

export interface Course {
  /** Set only by a successful teacher course-detail request. */
  managementRole?: RoleType.TEACHER | RoleType.ADMIN;
  id: number;
  title: string;
  description?: string | null;
  img_url?: string | null;
  overall_progress?: number;
  completed_materials?: number;
  application_status?: ApplicationStatus | null;
  total_materials?: number;
  is_enrolled?: boolean;
  progress?: {
    progress_percentage?: number;
  } | null;
  modules?: Module[];
}

export interface CourseProps {
  course: Course;
}

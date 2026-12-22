import type { StorageQuota } from "@/src/shared/api/upload";
export type Bucket = "day" | "week" | "month";
export interface CourseStats {
  course_id: number;
  title: string;
  enrolled: number;
  finished: number;
  completion_percent: number | null;
  completed_materials: number;
  assigned_materials: number;
  progress_percent: number | null;
  average_grade: number | null;
  attendance_percent: number | null;
}
export interface Performance {
  average_grade: number | null;
  average_test_score: number | null;
}
export interface Period extends Performance {
  period: string;
  active_students: number;
}
export interface AcademicDashboard extends Performance {
  courses: CourseStats[];
  progress_percent: number | null;
  marked_sessions: number;
  attendance_percent: number | null;
  bucket: Bucket;
  timezone: string;
  timeline: Period[];
}
export interface Group {
  group_name: string | null;
  students: number;
  progress_percent: number | null;
  average_grade: number | null;
  attendance_percent: number | null;
}
export interface Behind {
  course_id: number;
  user_id: number;
  full_name: string;
  group_name: string;
  progress_percent: number;
  group_percent: number;
}
export interface Work {
  course_id: number;
  assignment_id: number;
  material_id: number;
  title: string;
  user_id: number;
  full_name: string;
  submission_id: number | null;
  deadline: string;
  submitted_at: string | null;
}
export interface Material {
  course_id: number;
  material_id: number;
  title: string;
}
export interface Stop extends Material {
  students: number;
}
export interface GradeRange {
  low: number;
  high: number;
  count: number;
}
export interface TeacherDashboard extends AcademicDashboard {
  students: number;
  groups: Group[];
  behind_count: number;
  behind: Behind[];
  overdue_count: number;
  overdue: Work[];
  pending_count: number;
  pending: Work[];
  possible_stops: Stop[];
  grade_distribution: GradeRange[];
}
export interface Topic extends Material {
  tests: number;
  best_score_average: number;
  level: "strong" | "weak";
}
export interface Task extends Material {
  entity_id: number;
  kind: "homework" | "test";
  due_at: string | null;
  revision_required: boolean;
  exhausted: boolean;
}
export interface Session {
  course_id: number;
  session_id: number;
  topic: string;
  starts_at: string;
  timezone: string;
}
export interface StudentDashboard extends AcademicDashboard {
  deadlines: Task[];
  debts: Task[];
  upcoming_sessions: Session[];
  topics: Topic[];
}
export interface AIUsage {
  tests: number;
  bank_generations: number;
  feedback: number;
  summaries: number;
  summary_requests: number;
}
export interface OrganizationDashboard {
  tenant_id: number;
  students: number;
  teachers: number;
  courses: number;
  published_courses: number;
  popular_courses: CourseStats[];
  completion_percent: number | null;
  ai_usage: AIUsage;
  plan: string;
  effective_plan: string;
  subscription_status: string;
  features: { lecture_summaries: boolean; theme_versions: boolean };
  storage: StorageQuota;
}

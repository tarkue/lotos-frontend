import type {
  CodeHomework,
  PublicCodeHomework,
  CodeResult,
} from "./code-homework.dto";
import { ApplicationStatus } from "../enum/application-status.enum";
import { MaterialType } from "../enum/material-type.enum";
import { UserResponseDTO } from "./auth.dto";
import {
  CourseProgressResponseDTO,
  StudentProgressRowDTO,
} from "./student.dto";
import { HomeworkSubmissionFormat } from "../enum/homework-submission-format.enum";
import { HomeworkReviewResult } from "../enum/homework-review-result.enum";

export interface CourseCreateRequestDTO {
  title: string;
  description?: string | null;
  img_url?: string | null;
}

export interface CourseUpdateRequestDTO {
  title?: string | null;
  description?: string | null;
  img_url?: string | null;
}

export interface CourseResponseDTO {
  id: number;
  title: string;
  description?: string | null;
  img_url?: string | null;
  created_at: string;
  creator?: UserResponseDTO | null;
}

export interface CourseWithModulesResponseDTO {
  id: number;
  title: string;
  description?: string | null;
  img_url?: string | null;
  created_at: string;
  creator?: UserResponseDTO | null;
  modules: ModuleWithMaterialsResponseDTO[];
}

export interface ModuleCreateRequestDTO {
  title: string;
  position: number;
}

export interface ModuleUpdateRequestDTO {
  title?: string | null;
  position?: number | null;
}

export interface ModuleResponseDTO {
  id: number;
  title: string;
  position: number;
  course_id: number;
}

export interface ModuleWithMaterialsResponseDTO {
  id: number;
  title: string;
  position: number;
  course_id: number;
  materials: MaterialResponseDTO[];
}

export interface MaterialCreateRequestDTO {
  type: MaterialType;
  title: string;
  content_url?: string | null;
  text_content?: string | null;
  transcript?: string | null;
  position: number;
}

export interface MaterialUpdateRequestDTO {
  type?: MaterialType | null;
  title?: string | null;
  content_url?: string | null;
  text_content?: string | null;
  transcript?: string | null;
  position?: number | null;
}

export interface MaterialResponseDTO {
  id: number;
  module_id: number;
  type: MaterialType;
  material_id?: number;
  title: string;
  content_url?: string | null;
  text_content?: string | null;
  transcript?: string | null;
  position: number;
  has_homework: boolean;
  has_tests: boolean;
  files: MaterialFileInfoDTO[];
  tests?: TestSummaryResponseDTO[];
}

export interface FileResponseDTO {
  id: number;
  filename: string;
  original_filename: string;
  file_url: string;
  file_size: number;
  mime_type: string;
  uploaded_at: string;
}

export interface MaterialFileInfoDTO {
  id: number;
  file_id: number;
  file: FileResponseDTO;
}

export interface MaterialFileResponseDTO {
  id: number;
  material_id: number;
  file: FileResponseDTO;
}

export interface AddEditorRequestDTO {
  user_id: number;
}

export interface EditorResponseDTO {
  id: number;
  user: UserResponseDTO;
  course_id: number;
  granted_at: string;
  granted_by?: number | null;
  full_name: string;
}

export interface EditorListResponse {
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  editors: EditorResponseDTO[];
}

export interface CourseApplicationResponseDTO {
  id: number;
  course: CourseResponseDTO;
  user: UserResponseDTO;
  status: ApplicationStatus;
  applied_at: string;
  reviewed_at?: string | null;
  reviewer?: UserResponseDTO | null;
}

export interface PaginatedApplicationsResponseDTO {
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  applications: CourseApplicationResponseDTO[];
}

export interface CourseApplicationDetailResponseDTO {
  id: number;
  user: UserResponseDTO;
  course: CourseResponseDTO;
  status: ApplicationStatus;
  applied_at: string;
  reviewed_at?: string | null;
  reviewer?: UserResponseDTO | null;
}

export interface EnrolledStudentsListResponse {
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  students: {
    user: UserResponseDTO;
    progress: CourseProgressResponseDTO | null;
  }[];
}

export interface CourseProgressOverviewResponseDTO {
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  course_id: number;
  total_materials: number;
  total_tests: number;
  total_homework: number;
  students: StudentProgressRowDTO[];
  least_active: StudentProgressRowDTO[];
}

export interface TestSummaryResponseDTO {
  id: number;
  title: string;
  material_id: number;
  module_id: number;
  num_questions: number;
  time_limit_seconds?: number | null;
  pass_threshold: number;
  status: string;
  generated_by_nn: boolean;
}

export interface TestsListResponseDTO {
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  tests: TestSummaryResponseDTO[];
}

export interface HomeworkH5pActivityDTO {
  id: string;
  title: string;
}

export interface HomeworkCreateRequestDTO {
  code_config?: CodeHomework;
  description: string;
  allowed_formats: HomeworkSubmissionFormat[];
  deadline: string;
}

export interface HomeworkResponseDTO {
  code_config?: PublicCodeHomework | null;
  h5p_activity?: HomeworkH5pActivityDTO | null;
  id: number;
  course_id: number;
  module_id: number;
  material_id: number;
  created_by?: number | null;
  description: string;
  allowed_formats: HomeworkSubmissionFormat[];
  deadline: string;
  created_at: string;
}

export type HomeworkSubmissionStatus =
  "pending_review" | "reviewed" | "overdue";

export interface HomeworkReviewRequestDTO {
  review_result: HomeworkReviewResult;
  review_comment?: string | null;
}

export interface HomeworkSubmissionResponseDTO {
  code_results?: CodeResult[] | null;
  id: number;
  assignment_id: number;
  student_id: number;
  full_name?: string | null;
  group_name?: string | null;
  text_answer?: string | null;
  status: HomeworkSubmissionStatus;
  review_result?: HomeworkReviewResult | null;
  review_comment?: string | null;
  reviewed_by?: number | null;
  reviewed_at?: string | null;
  submitted_at: string;
  updated_at: string;
  files: FileResponseDTO[];
}

export interface PaginatedHomeworkSubmissionsResponseDTO {
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
  submissions: HomeworkSubmissionResponseDTO[];
}

export interface HomeworkStudentItemResponseDTO {
  code_config?: PublicCodeHomework | null;
  h5p_activity?: HomeworkH5pActivityDTO | null;
  id: number;
  course_id: number;
  module_id: number;
  material_id: number;
  created_by?: number | null;
  description: string;
  allowed_formats: HomeworkSubmissionFormat[];
  deadline: string;
  created_at: string;
  status?: HomeworkSubmissionStatus | null;
  can_resubmit: boolean;
  submission?: HomeworkSubmissionResponseDTO | null;
}

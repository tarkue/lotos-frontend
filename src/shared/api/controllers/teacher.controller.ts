import type { ApplicationStatus } from "../enum/application-status.enum";
import type { CodeHomework, Runtime } from "../dto/code-homework.dto";
import { BaseClient } from "../base/base.client";
import { MessageResponseDTO } from "../dto/auth.dto";
import { CoursesCatalogParams } from "../dto/course.dto";
import { PaginatedCoursesResponseDTO } from "../dto/student.dto";
import {
  AddEditorRequestDTO,
  CourseApplicationDetailResponseDTO,
  CourseCreateRequestDTO,
  CourseProgressOverviewResponseDTO,
  CourseResponseDTO,
  CourseUpdateRequestDTO,
  CourseWithModulesResponseDTO,
  EditorListResponse,
  EditorResponseDTO,
  EnrolledStudentsListResponse,
  FileResponseDTO,
  HomeworkCreateRequestDTO,
  HomeworkH5pActivityDTO,
  HomeworkResponseDTO,
  HomeworkReviewRequestDTO,
  HomeworkSubmissionResponseDTO,
  MaterialCreateRequestDTO,
  MaterialFileResponseDTO,
  MaterialResponseDTO,
  MaterialUpdateRequestDTO,
  ModuleCreateRequestDTO,
  ModuleResponseDTO,
  ModuleUpdateRequestDTO,
  ModuleWithMaterialsResponseDTO,
  PaginatedApplicationsResponseDTO,
  PaginatedHomeworkSubmissionsResponseDTO,
  TestsListResponseDTO,
} from "../dto/teacher.dto";
import { PaginatedCommentsResponseDTO } from "../dto/common.dto";

export class TeacherClient extends BaseClient {
  constructor(baseURL?: string) {
    super(baseURL);

    this.getMyCourses = this.getMyCourses.bind(this);
    this.createCourse = this.createCourse.bind(this);
    this.getCourse = this.getCourse.bind(this);
    this.updateCourse = this.updateCourse.bind(this);
    this.deleteCourse = this.deleteCourse.bind(this);
    this.createModule = this.createModule.bind(this);
    this.getModule = this.getModule.bind(this);
    this.updateModule = this.updateModule.bind(this);
    this.deleteModule = this.deleteModule.bind(this);
    this.createMaterial = this.createMaterial.bind(this);
    this.updateMaterial = this.updateMaterial.bind(this);
    this.deleteMaterial = this.deleteMaterial.bind(this);
    this.uploadFile = this.uploadFile.bind(this);
    this.attachFiles = this.attachFiles.bind(this);
    this.detachFile = this.detachFile.bind(this);
    this.addEditor = this.addEditor.bind(this);
    this.getEditors = this.getEditors.bind(this);
    this.removeEditor = this.removeEditor.bind(this);
    this.getCourseApplications = this.getCourseApplications.bind(this);
    this.approveApplication = this.approveApplication.bind(this);
    this.rejectApplication = this.rejectApplication.bind(this);
    this.getMaterial = this.getMaterial.bind(this);
    this.getStudentsFromCourse = this.getStudentsFromCourse.bind(this);
    this.deleteUserFromCourse = this.deleteUserFromCourse.bind(this);
    this.getCourseProgressOverview = this.getCourseProgressOverview.bind(this);
    this.getModuleTests = this.getModuleTests.bind(this);
    this.createHomework = this.createHomework.bind(this);
    this.getHomeworkForMaterial = this.getHomeworkForMaterial.bind(this);
    this.getHomeworkSubmissions = this.getHomeworkSubmissions.bind(this);
    this.reviewHomework = this.reviewHomework.bind(this);
    this.getCommentsForMaterial = this.getCommentsForMaterial.bind(this);
    this.getCommentsForTest = this.getCommentsForTest.bind(this);
  }

  async deleteUserFromCourse(courseId: number, userId: number) {
    return await this.delete(`/teacher/courses/${courseId}/students/${userId}`);
  }

  async getStudentsFromCourse(
    courseId: number,
    params?: CoursesCatalogParams,
    options?: {
      accessToken?: string;
    },
  ): Promise<EnrolledStudentsListResponse> {
    return await this.get(
      `/teacher/courses/${courseId}/students`,
      options
        ? {
            params,
            headers: {
              Authorization: `Bearer ${options.accessToken}`,
            },
          }
        : { params },
    );
  }

  async getMaterial(
    courseId: number,
    moduleId: number,
    materialId: number,
    options?: {
      accessToken?: string;
    },
  ): Promise<MaterialResponseDTO> {
    return await this.get(
      `/teacher/courses/${courseId}/modules/${moduleId}/materials/${materialId}`,
      options
        ? {
            headers: {
              Authorization: `Bearer ${options.accessToken}`,
            },
          }
        : undefined,
    );
  }

  // Courses
  async getMyCourses(
    params?: CoursesCatalogParams,
    options?: {
      accessToken?: string;
    },
  ): Promise<PaginatedCoursesResponseDTO> {
    return await this.get<PaginatedCoursesResponseDTO>(
      "/teacher/courses",
      options
        ? {
            headers: {
              Authorization: `Bearer ${options.accessToken}`,
            },
            params,
          }
        : undefined,
    );
  }

  async createCourse(data: CourseCreateRequestDTO): Promise<CourseResponseDTO> {
    return await this.post("/teacher/courses", data);
  }

  async getCourse(
    courseId: number,
    options?: {
      accessToken?: string;
    },
  ): Promise<CourseWithModulesResponseDTO> {
    return await this.get<CourseWithModulesResponseDTO>(
      `/teacher/courses/${courseId}`,
      options
        ? {
            headers: {
              Authorization: `Bearer ${options.accessToken}`,
            },
          }
        : undefined,
    );
  }

  async updateCourse(
    courseId: number,
    data: CourseUpdateRequestDTO,
  ): Promise<CourseResponseDTO> {
    return await this.put(`/teacher/courses/${courseId}`, data, {
      headers: {
        Authorization: `Bearer ${this.tokenStorage.getAccessToken()}`,
      },
    });
  }

  async deleteCourse(courseId: number): Promise<MessageResponseDTO> {
    return await this.delete(`/teacher/courses/${courseId}`);
  }

  // Modules
  async createModule(
    courseId: number,
    data: ModuleCreateRequestDTO,
  ): Promise<ModuleResponseDTO> {
    return await this.post(`/teacher/courses/${courseId}/modules`, data);
  }

  async getModule(
    courseId: number,
    moduleId: number,
    options?: {
      accessToken?: string;
    },
  ): Promise<ModuleWithMaterialsResponseDTO> {
    return await this.get(
      `/teacher/courses/${courseId}/modules/${moduleId}`,
      options
        ? {
            headers: {
              Authorization: `Bearer ${options.accessToken}`,
            },
          }
        : undefined,
    );
  }

  async updateModule(
    courseId: number,
    moduleId: number,
    data: ModuleUpdateRequestDTO,
  ): Promise<ModuleResponseDTO> {
    return await this.put(
      `/teacher/courses/${courseId}/modules/${moduleId}`,
      data,
    );
  }

  async deleteModule(
    courseId: number,
    moduleId: number,
  ): Promise<MessageResponseDTO> {
    return await this.delete(
      `/teacher/courses/${courseId}/modules/${moduleId}`,
    );
  }

  // Materials
  async createMaterial(
    courseId: number,
    moduleId: number,
    data: MaterialCreateRequestDTO,
  ): Promise<MaterialResponseDTO> {
    return await this.post(
      `/teacher/courses/${courseId}/modules/${moduleId}/materials`,
      data,
    );
  }

  async updateMaterial(
    courseId: number,
    moduleId: number,
    materialId: number,
    data: MaterialUpdateRequestDTO,
  ): Promise<MaterialResponseDTO> {
    return await this.put(
      `/teacher/courses/${courseId}/modules/${moduleId}/materials/${materialId}`,
      data,
    );
  }

  async deleteMaterial(
    courseId: number,
    moduleId: number,
    materialId: number,
  ): Promise<MessageResponseDTO> {
    return await this.delete(
      `/teacher/courses/${courseId}/modules/${moduleId}/materials/${materialId}`,
    );
  }

  // Files
  async createUpload(headers: Record<string, string>) {
    const response = await this.client.post("/uploads", undefined, { headers });
    const location = response.headers.location;
    if (
      typeof location !== "string" ||
      !/^\/api\/uploads\/[a-f0-9-]{36}$/i.test(location)
    )
      throw new Error("Некорректный адрес загрузки");
    return location.slice(4);
  }

  async uploadFile(file: File, signal?: AbortSignal): Promise<FileResponseDTO> {
    const formData = new FormData();
    formData.append("file", file);

    return await this.post("/teacher/files/upload", formData, {
      signal,
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
  }

  async attachFiles(
    courseId: number,
    moduleId: number,
    materialId: number,
    fileIds: number[],
  ): Promise<MaterialFileResponseDTO[]> {
    return await this.post(
      `/teacher/courses/${courseId}/modules/${moduleId}/materials/${materialId}/files`,
      [...new Set(fileIds)],
    );
  }

  async detachFile(
    courseId: number,
    moduleId: number,
    materialId: number,
    fileId: number,
  ): Promise<MessageResponseDTO> {
    return await this.delete(
      `/teacher/courses/${courseId}/modules/${moduleId}/materials/${materialId}/files/${fileId}`,
    );
  }

  // Editors
  async addEditor(
    courseId: number,
    data: AddEditorRequestDTO,
  ): Promise<EditorResponseDTO> {
    return await this.post(`/teacher/courses/${courseId}/editors`, data);
  }

  async getEditors(
    courseId: number,
    params: { search?: string; page?: number },
    options?: {
      accessToken?: string;
    },
  ): Promise<EditorListResponse> {
    return await this.get(`/teacher/courses/${courseId}/editors`, {
      params: params,
      headers: {
        Authorization: `Bearer ${options?.accessToken}`,
      },
    });
  }

  async removeEditor(
    courseId: number,
    editorId: number,
  ): Promise<MessageResponseDTO> {
    return await this.delete(
      `/teacher/courses/${courseId}/editors/${editorId}`,
    );
  }

  // Applications
  async getCourseApplications(
    courseId: number,
    params?: {
      page?: number;
      page_size?: number;
      status?: ApplicationStatus;
    },
    options?: {
      accessToken?: string;
    },
  ): Promise<PaginatedApplicationsResponseDTO> {
    return await this.get(
      `/teacher/courses/${courseId}/applications`,
      options
        ? {
            params,
            headers: {
              Authorization: `Bearer ${options.accessToken}`,
            },
          }
        : { params },
    );
  }

  async approveApplication(
    applicationId: number,
  ): Promise<CourseApplicationDetailResponseDTO> {
    return await this.post(`/teacher/applications/${applicationId}/approve`);
  }

  async rejectApplication(
    applicationId: number,
  ): Promise<CourseApplicationDetailResponseDTO> {
    return await this.post(`/teacher/applications/${applicationId}/reject`);
  }

  // Course Progress
  async getCourseProgressOverview(
    courseId: number,
    params?: { page?: number; page_size?: number },
    options?: {
      accessToken?: string;
    },
  ): Promise<CourseProgressOverviewResponseDTO> {
    return await this.get(
      `/teacher/courses/${courseId}/progress`,
      options
        ? {
            params,
            headers: {
              Authorization: `Bearer ${options.accessToken}`,
            },
          }
        : { params },
    );
  }

  // Tests in Module
  async getModuleTests(
    courseId: number,
    moduleId: number,
    options?: {
      accessToken?: string;
    },
  ): Promise<TestsListResponseDTO> {
    return await this.get(
      `/teacher/courses/${courseId}/modules/${moduleId}/tests`,
      options
        ? {
            headers: {
              Authorization: `Bearer ${options.accessToken}`,
            },
          }
        : undefined,
    );
  }

  codeRuntimes(): Promise<Runtime[]> {
    return this.get("/teacher/code-homework/runtimes");
  }

  createCodeLesson(
    course: number,
    module: number,
    data: HomeworkCreateRequestDTO & {
      title: string;
      position: number;
      code_config: CodeHomework;
    },
  ): Promise<{ material_id: number }> {
    return this.post(
      `/teacher/courses/${course}/modules/${module}/code-homework`,
      data,
    );
  }

  // Homework
  async createHomework(
    courseId: number,
    moduleId: number,
    materialId: number,
    data: HomeworkCreateRequestDTO,
  ): Promise<HomeworkResponseDTO> {
    return await this.post(
      `/teacher/courses/${courseId}/modules/${moduleId}/materials/${materialId}/homework`,
      data,
    );
  }

  async updateHomeworkDescription(
    { course_id, module_id, material_id, id }: HomeworkResponseDTO,
    description: string,
    h5pActivity?: HomeworkH5pActivityDTO,
  ): Promise<HomeworkResponseDTO> {
    return this.patch(
      `/teacher/courses/${course_id}/modules/${module_id}/materials/${material_id}/homework/${id}`,
      { description, h5p_activity: h5pActivity },
    );
  }

  async getHomeworkForMaterial(
    courseId: number,
    moduleId: number,
    materialId: number,
    options?: {
      accessToken?: string;
    },
  ): Promise<HomeworkResponseDTO[]> {
    return await this.get(
      `/teacher/courses/${courseId}/modules/${moduleId}/materials/${materialId}/homework`,
      options
        ? {
            headers: {
              Authorization: `Bearer ${options.accessToken}`,
            },
          }
        : undefined,
    );
  }

  async getHomeworkSubmissions(
    courseId: number,
    moduleId: number,
    materialId: number,
    assignmentId: number,
    options?: {
      accessToken?: string;
      search?: string;
      page?: number;
    },
  ): Promise<PaginatedHomeworkSubmissionsResponseDTO> {
    return await this.get(
      `/teacher/courses/${courseId}/modules/${moduleId}/materials/${materialId}/homework/${assignmentId}/submissions`,
      {
        params: { search: options?.search, page: options?.page },
        headers: options?.accessToken
          ? { Authorization: `Bearer ${options.accessToken}` }
          : undefined,
      },
    );
  }
  async reviewHomework(
    courseId: number,
    moduleId: number,
    materialId: number,
    assignmentId: number,
    submissionId: number,
    data: HomeworkReviewRequestDTO,
  ): Promise<HomeworkSubmissionResponseDTO> {
    return await this.post(
      `/teacher/courses/${courseId}/modules/${moduleId}/materials/${materialId}/homework/${assignmentId}/submissions/${submissionId}/review`,
      data,
    );
  }

  // Comments
  async getCommentsForMaterial(
    courseId: number,
    moduleId: number,
    materialId: number,
    params?: { page?: number; page_size?: number },
    options?: {
      accessToken?: string;
    },
  ): Promise<PaginatedCommentsResponseDTO> {
    return await this.get(
      `/students/my-courses/${courseId}/modules/${moduleId}/materials/${materialId}/comments`,
      options
        ? {
            params,
            headers: {
              Authorization: `Bearer ${options.accessToken}`,
            },
          }
        : { params },
    );
  }

  async getCommentsForTest(
    courseId: number,
    moduleId: number,
    materialId: number,
    testId: number,
    params?: { page?: number; page_size?: number },
    options?: {
      accessToken?: string;
    },
  ): Promise<PaginatedCommentsResponseDTO> {
    return await this.get(
      `/students/my-courses/${courseId}/modules/${moduleId}/materials/${materialId}/tests/${testId}/comments`,
      options
        ? {
            params,
            headers: {
              Authorization: `Bearer ${options.accessToken}`,
            },
          }
        : { params },
    );
  }
}

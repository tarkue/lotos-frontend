import type { CodeResult } from "../dto/code-homework.dto";
import { BaseClient } from "../base/base.client";
import { MessageResponseDTO } from "../dto/auth.dto";
import { CoursesCatalogParams } from "../dto/course.dto";
import {
  CommentReactionRequestDTO,
  CommentReactionSummaryResponseDTO,
  CommentResponseDTO,
  CreateCommentRequestDTO,
  PaginatedCommentsResponseDTO,
} from "../dto/common.dto";
import {
  CourseCardResponseDTO,
  EnrolledCourseDetailResponseDTO,
  LessonProgressResponseDTO,
  MaterialDetailForStudentDTO,
  ModuleWithMaterialsResponse,
  MyCoursesResponseDTO,
  MyTestAttemptSummaryDTO,
  PaginatedCoursesResponseDTO,
  QuestionAttemptResponseDTO,
  SubmitAnswerRequestDTO,
  SubmitTestRequestDTO,
  TestAttemptResponseDTO,
  TestAttemptWithBlockResponseDTO,
  TestAttemptWithFeedbackResponseDTO,
  TestForStudentDTO,
  TestResultResponseDTO,
} from "../dto/student.dto";
import {
  CourseApplicationResponseDTO,
  PaginatedApplicationsResponseDTO,
  HomeworkStudentItemResponseDTO,
  HomeworkSubmissionResponseDTO,
} from "../dto/teacher.dto";

export class StudentClient extends BaseClient {
  checkCode(
    homework: HomeworkStudentItemResponseDTO,
    action: "run" | "submit",
    source: string,
  ): Promise<CodeResult[]> {
    const { course_id, module_id, material_id, id } = homework;
    return this.post(
      `/students/my-courses/${course_id}/modules/${module_id}/materials/${material_id}/homework/${id}/code/${action}`,
      { source },
      { timeout: 90_000 },
    );
  }

  constructor(baseURL?: string) {
    super(baseURL);

    this.getCoursesCatalog = this.getCoursesCatalog.bind(this);
    this.getCoursePublicInfo = this.getCoursePublicInfo.bind(this);
    this.applyForCourse = this.applyForCourse.bind(this);
    this.getMyApplications = this.getMyApplications.bind(this);
    this.cancelApplication = this.cancelApplication.bind(this);
    this.getMyCourses = this.getMyCourses.bind(this);
    this.getEnrolledCourse = this.getEnrolledCourse.bind(this);
    this.getModule = this.getModule.bind(this);
    this.getMaterialDetail = this.getMaterialDetail.bind(this);
    this.completeMaterial = this.completeMaterial.bind(this);
    this.getTest = this.getTest.bind(this);
    this.startTest = this.startTest.bind(this);
    this.submitAnswer = this.submitAnswer.bind(this);
    this.finishTest = this.finishTest.bind(this);
    this.getTestResult = this.getTestResult.bind(this);
    this.getMyTestAttempts = this.getMyTestAttempts.bind(this);
    this.submitAnswerAll = this.submitAnswerAll.bind(this);
    this.getQuestionHint = this.getQuestionHint.bind(this);
    this.getCommentsForMaterial = this.getCommentsForMaterial.bind(this);
    this.createCommentForMaterial = this.createCommentForMaterial.bind(this);
    this.getCommentsForTest = this.getCommentsForTest.bind(this);
    this.createCommentForTest = this.createCommentForTest.bind(this);
    this.reactToComment = this.reactToComment.bind(this);
    this.deleteComment = this.deleteComment.bind(this);
    this.getHomeworkForMaterial = this.getHomeworkForMaterial.bind(this);
    this.submitHomework = this.submitHomework.bind(this);
    this.getMySubmission = this.getMySubmission.bind(this);
  }

  // Courses Catalog
  async getCoursesCatalog(
    params?: CoursesCatalogParams,
    options?: {
      accessToken?: string;
    },
  ): Promise<PaginatedCoursesResponseDTO> {
    return await this.get("/students/courses", {
      params,
      headers: options?.accessToken
        ? { Authorization: `Bearer ${options.accessToken}` }
        : undefined,
    });
  }

  async getCoursePublicInfo(
    courseId: number,
    options?: {
      accessToken?: string;
    },
  ): Promise<CourseCardResponseDTO> {
    return await this.get(`/students/courses/${courseId}`, {
      headers: {
        "Cache-Control": "no-cache",
        ...(options?.accessToken && {
          Authorization: `Bearer ${options.accessToken}`,
        }),
      },
    });
  }

  async applyForCourse(
    courseId: number,
  ): Promise<CourseApplicationResponseDTO> {
    return await this.post(`/students/courses/${courseId}/apply`);
  }

  // Applications
  async getMyApplications(): Promise<PaginatedApplicationsResponseDTO> {
    return await this.get("/students/applications");
  }

  async cancelApplication(applicationId: number): Promise<MessageResponseDTO> {
    return await this.delete(`/students/applications/${applicationId}`);
  }

  // My Courses
  async getMyCourses(options?: {
    page?: number;
    accessToken?: string;
  }): Promise<MyCoursesResponseDTO> {
    return await this.get(
      "/students/my-courses",
      options
        ? {
            params: { page: options.page },
            headers: {
              Authorization: `Bearer ${options.accessToken}`,
            },
          }
        : undefined,
    );
  }

  async getEnrolledCourse(
    courseId: number,
    options?: {
      accessToken?: string;
    },
  ): Promise<EnrolledCourseDetailResponseDTO> {
    return await this.get(
      `/students/my-courses/${courseId}`,
      options
        ? {
            headers: {
              Authorization: `Bearer ${options.accessToken}`,
            },
          }
        : undefined,
    );
  }

  async getModule(
    courseId: number,
    moduleId: number,
    options?: {
      accessToken?: string;
    },
  ): Promise<ModuleWithMaterialsResponse> {
    return await this.get(
      `/students/my-courses/${courseId}/modules/${moduleId}`,
      options
        ? {
            headers: {
              Authorization: `Bearer ${options.accessToken}`,
            },
          }
        : undefined,
    );
  }

  async getMaterialDetail(
    courseId: number,
    moduleId: number,
    materialId: number,
    options?: {
      accessToken?: string;
    },
  ): Promise<MaterialDetailForStudentDTO> {
    return await this.get(
      `/students/my-courses/${courseId}/modules/${moduleId}/materials/${materialId}`,
      options
        ? {
            headers: {
              Authorization: `Bearer ${options.accessToken}`,
            },
          }
        : undefined,
    );
  }

  async completeMaterial(
    courseId: number,
    moduleId: number,
    materialId: number,
  ): Promise<LessonProgressResponseDTO> {
    return await this.post(
      `/students/my-courses/${courseId}/modules/${moduleId}/materials/${materialId}/complete`,
    );
  }

  // Tests
  async getTest(
    courseId: number,
    moduleId: number,
    materialId: number,
    testId: number,
    options?: {
      accessToken?: string;
    },
  ): Promise<TestForStudentDTO> {
    return await this.get(
      `/students/my-courses/${courseId}/modules/${moduleId}/materials/${materialId}/tests/${testId}`,
      options
        ? {
            headers: {
              Authorization: `Bearer ${options?.accessToken}`,
            },
          }
        : undefined,
    );
  }

  async startTest(
    courseId: number,
    moduleId: number,
    materialId: number,
    testId: number,
    options?: {
      accessToken?: string;
    },
  ): Promise<TestAttemptResponseDTO> {
    return await this.post(
      `/students/my-courses/${courseId}/modules/${moduleId}/materials/${materialId}/tests/${testId}/start`,
      undefined,
      options
        ? {
            headers: {
              Authorization: `Bearer ${options?.accessToken}`,
            },
          }
        : undefined,
    );
  }

  async submitAnswer(
    courseId: number,
    moduleId: number,
    materialId: number,
    testId: number,
    attemptId: number,
    data: SubmitAnswerRequestDTO,
  ): Promise<QuestionAttemptResponseDTO> {
    return await this.post(
      `/students/my-courses/${courseId}/modules/${moduleId}/materials/${materialId}/tests/${testId}/attempts/${attemptId}/answer`,
      data,
    );
  }

  async finishTest(
    courseId: number,
    moduleId: number,
    materialId: number,
    testId: number,
    attemptId: number,
  ): Promise<TestAttemptWithBlockResponseDTO> {
    return await this.post(
      `/students/my-courses/${courseId}/modules/${moduleId}/materials/${materialId}/tests/${testId}/attempts/${attemptId}/finish`,
    );
  }

  async getTestResult(
    attemptId: number,
    access_token?: string,
  ): Promise<TestResultResponseDTO> {
    return await this.get(
      `/students/test-attempts/${attemptId}/result`,
      access_token
        ? {
            headers: {
              Authorization: `Bearer ${access_token}`,
            },
          }
        : undefined,
    );
  }

  async getMyTestAttempts(
    courseId: number,
    moduleId: number,
    materialId: number,
    testId: number,
    options?: {
      accessToken?: string;
    },
  ): Promise<MyTestAttemptSummaryDTO[]> {
    return await this.get(
      `/students/my-courses/${courseId}/modules/${moduleId}/materials/${materialId}/tests/${testId}/attempts`,
      options
        ? {
            headers: {
              Authorization: `Bearer ${options?.accessToken}`,
            },
          }
        : undefined,
    );
  }

  // Test with bulk submit
  async submitAnswerAll(
    courseId: number,
    moduleId: number,
    materialId: number,
    testId: number,
    attemptId: number,
    data: SubmitTestRequestDTO,
    with_feedback?: boolean,
    options?: {
      accessToken?: string;
    },
  ): Promise<TestAttemptWithFeedbackResponseDTO> {
    return await this.post(
      `/students/my-courses/${courseId}/modules/${moduleId}/materials/${materialId}/tests/${testId}/attempts/${attemptId}/submit${with_feedback ? "-with-feedback" : ""}`,
      data,
      options
        ? {
            headers: {
              Authorization: `Bearer ${options?.accessToken}`,
            },
          }
        : undefined,
    );
  }

  // Question hint
  async getQuestionHint(
    courseId: number,
    moduleId: number,
    materialId: number,
    testId: number,
    attemptId: number,
    questionId: number,
    options?: {
      accessToken?: string;
    },
  ): Promise<{ question_id: number; hint_text: string }> {
    return await this.get(
      `/students/my-courses/${courseId}/modules/${moduleId}/materials/${materialId}/tests/${testId}/attempts/${attemptId}/questions/${questionId}/hint`,
      options
        ? {
            headers: {
              Authorization: `Bearer ${options?.accessToken}`,
            },
          }
        : undefined,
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
              Authorization: `Bearer ${options?.accessToken}`,
            },
          }
        : { params },
    );
  }

  async createCommentForMaterial(
    courseId: number,
    moduleId: number,
    materialId: number,
    data: CreateCommentRequestDTO,
    options?: {
      accessToken?: string;
    },
  ): Promise<CommentResponseDTO> {
    return await this.post(
      `/students/my-courses/${courseId}/modules/${moduleId}/materials/${materialId}/comments`,
      data,
      options
        ? {
            headers: {
              Authorization: `Bearer ${options?.accessToken}`,
            },
          }
        : undefined,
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
              Authorization: `Bearer ${options?.accessToken}`,
            },
          }
        : { params },
    );
  }

  async createCommentForTest(
    courseId: number,
    moduleId: number,
    materialId: number,
    testId: number,
    data: CreateCommentRequestDTO,
    options?: {
      accessToken?: string;
    },
  ): Promise<CommentResponseDTO> {
    return await this.post(
      `/students/my-courses/${courseId}/modules/${moduleId}/materials/${materialId}/tests/${testId}/comments`,
      data,
      options
        ? {
            headers: {
              Authorization: `Bearer ${options?.accessToken}`,
            },
          }
        : undefined,
    );
  }

  async reactToComment(
    commentId: number,
    data: CommentReactionRequestDTO,
    options?: {
      accessToken?: string;
    },
  ): Promise<CommentReactionSummaryResponseDTO> {
    return await this.post(
      `/students/comments/${commentId}/reaction`,
      data,
      options
        ? {
            headers: {
              Authorization: `Bearer ${options?.accessToken}`,
            },
          }
        : undefined,
    );
  }

  async deleteComment(
    commentId: number,
    options?: {
      accessToken?: string;
    },
  ): Promise<MessageResponseDTO> {
    return await this.delete(
      `/students/comments/${commentId}`,
      options
        ? {
            headers: {
              Authorization: `Bearer ${options?.accessToken}`,
            },
          }
        : undefined,
    );
  }

  // Homework
  async getHomeworkForMaterial(
    courseId: number,
    moduleId: number,
    materialId: number,
    options?: {
      accessToken?: string;
    },
  ): Promise<HomeworkStudentItemResponseDTO[]> {
    return await this.get(
      `/students/my-courses/${courseId}/modules/${moduleId}/materials/${materialId}/homework`,
      options
        ? {
            headers: {
              Authorization: `Bearer ${options?.accessToken}`,
            },
          }
        : undefined,
    );
  }

  async submitHomework(
    courseId: number,
    moduleId: number,
    materialId: number,
    assignmentId: number,
    data: FormData,
    options?: {
      accessToken?: string;
    },
  ): Promise<HomeworkSubmissionResponseDTO> {
    return await this.post(
      `/students/my-courses/${courseId}/modules/${moduleId}/materials/${materialId}/homework/${assignmentId}/submit`,
      data,
      options
        ? {
            headers: {
              Authorization: `Bearer ${options?.accessToken}`,
            },
          }
        : undefined,
    );
  }

  async getMySubmission(
    courseId: number,
    moduleId: number,
    materialId: number,
    assignmentId: number,
    options?: {
      accessToken?: string;
    },
  ): Promise<HomeworkSubmissionResponseDTO> {
    return await this.get(
      `/students/my-courses/${courseId}/modules/${moduleId}/materials/${materialId}/homework/${assignmentId}/submission`,
      options
        ? {
            headers: {
              Authorization: `Bearer ${options?.accessToken}`,
            },
          }
        : undefined,
    );
  }
}

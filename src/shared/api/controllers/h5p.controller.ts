import { BaseClient } from "../base/base.client";
import type {
  HomeworkH5pActivityDTO,
  HomeworkResponseDTO,
} from "../dto/teacher.dto";

type SessionResponse = { ticket: string };

export class H5pClient extends BaseClient {
  createHomework(
    courseId: number,
    moduleId: number,
    data: {
      title: string;
      position: number;
      description: string;
      deadline: string;
      h5p_activity: HomeworkH5pActivityDTO;
    },
  ): Promise<HomeworkResponseDTO> {
    return this.post(
      `/h5p/courses/${courseId}/modules/${moduleId}/homework`,
      data,
    );
  }

  editorSession(courseId: number, contentId?: string) {
    return this.post<{ content_id: string | null }, SessionResponse>(
      `/h5p/courses/${courseId}/editor-session`,
      {
        content_id: contentId ?? null,
      },
    );
  }

  playerSession(courseId: number, homeworkId: number, contentId: string) {
    return this.post<{ content_id: string | null }, SessionResponse>(
      `/h5p/courses/${courseId}/homework/${homeworkId}/player-session`,
      { content_id: contentId },
    );
  }
}

import { BaseClient } from "../base/base.client";

type SessionResponse = { ticket: string };

export class H5pClient extends BaseClient {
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

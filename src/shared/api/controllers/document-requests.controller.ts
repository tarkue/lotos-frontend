import { BaseClient } from "../base/base.client";

const root = "/document-requests";
export const DOCUMENT_PAGE_SIZE = 10;

export interface DocumentRequest {
  id: number;
  title: string;
  description: string;
}

export interface Assignment extends DocumentRequest {
  submitted_at: string | null;
}

export interface Recipient {
  student_id: number;
  first_name: string;
  last_name: string;
  group_name: string | null;
  submitted_at: string | null;
}

interface Page<T> {
  items: T[];
  total: number;
}

export class DocumentRequestsClient extends BaseClient {
  groups() {
    return this.get<string[]>(root + "/admin/groups");
  }

  publish(
    details: {
      title: string;
      description: string;
      audience: "all" | "groups";
      groups: string[];
    },
    file: File,
  ) {
    const data = new FormData();
    data.set("details", JSON.stringify(details));
    data.set("file", file);
    return this.post<FormData, DocumentRequest>(root + "/admin", data);
  }

  published(page: number) {
    return this.page<DocumentRequest>("/admin", page);
  }

  mine(page: number) {
    return this.page<Assignment>("/mine", page);
  }

  recipients(id: number, page: number) {
    return this.page<Recipient>(`/admin/${id}/recipients`, page);
  }

  private page<T>(path: string, page: number) {
    return this.get<Page<T>>(root + path, {
      params: { page, page_size: DOCUMENT_PAGE_SIZE },
    });
  }

  template(id: number) {
    return this.get<Blob>(`${root}/mine/${id}/template`, {
      responseType: "blob",
    });
  }

  response(id: number, studentId: number) {
    return this.get<Blob>(
      `${root}/admin/${id}/recipients/${studentId}/response`,
      { responseType: "blob" },
    );
  }

  submit(id: number, file: File) {
    const data = new FormData();
    data.set("file", file);
    return this.put<FormData, void>(`${root}/mine/${id}/response`, data);
  }
}

import { api } from "./index";

export function readFile(id: number, signal?: AbortSignal) {
  return api.request<Blob>({
    url: `/files/${id}/download`,
    responseType: "blob",
    signal,
    timeout: 0,
  });
}

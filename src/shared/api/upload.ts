import { sha256 } from "@noble/hashes/sha2";
import { bytesToHex } from "@noble/hashes/utils";
import { isAxiosError } from "axios";
import { api } from "./index";
import type { FileResponseDTO } from "./dto/teacher.dto";

export type StorageQuota = {
  available_bytes: number;
  reserved_bytes: number;
  limit_bytes: number;
  used_bytes: number;
  over_quota: boolean;
};
export const storageQuota = () =>
  api.request<StorageQuota>({ url: "/files/storage" });
const tus = { "Tus-Resumable": "1.0.0" };
type Status = {
  status:
    "uploading" | "uploaded" | "completed" | "failed" | "cancelled" | "expired";
  uploaded_bytes: number;
  total_bytes: number;
  max_chunk_size: number;
  file: FileResponseDTO | null;
};

const encode = (text: string) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(text)));
const block = 2 ** 20;

async function digest(file: File, signal: AbortSignal) {
  const hash = sha256.create();
  for (let start = 0; start < file.size; start += block) {
    signal.throwIfAborted();
    hash.update(
      new Uint8Array(await file.slice(start, start + block).arrayBuffer()),
    );
  }
  return bytesToHex(hash.digest());
}

export class Upload {
  private path = "";
  private key = "";
  constructor(readonly file: File) {}

  private clear() {
    if (this.key && sessionStorage.getItem(this.key) === this.path)
      sessionStorage.removeItem(this.key);
    this.path = "";
  }

  async cancel() {
    if (!this.path) return;
    try {
      await api.request({ url: this.path, method: "DELETE", headers: tus });
    } catch (error) {
      if (!isAxiosError(error)) throw error;
      const status = error.response?.status;
      if (status === 409) {
        const state = await api.request<Status>({ url: this.path + "/status" });
        if (state.status !== "completed") throw error;
        this.clear();
        return state.file;
      }
      if (![403, 404, 410].includes(status ?? 0)) throw error;
    }
    this.clear();
  }

  async run(
    signal: AbortSignal,
    progress: (percent: number) => void,
    checking: () => void,
  ) {
    const file = this.file;
    if (!file.size) throw new Error("Файл пуст");
    if (!this.path) {
      const hash = await digest(file, signal);
      signal.throwIfAborted();
      this.key = [
        "upload",
        api.teacher.tokenStorage.getSessionId(),
        hash,
        file.name,
      ].join(":");
      const saved = sessionStorage.getItem(this.key);
      if (saved && /^\/uploads\/[a-f0-9-]{36}$/i.test(saved)) this.path = saved;
      else {
        // Let creation finish even on cancellation so DELETE can release its reservation.
        this.path = await api.teacher.createUpload({
          ...tus,
          "Upload-Length": String(file.size),
          "Upload-Metadata": `filename ${encode(file.name)},filetype ${encode(file.type || "application/octet-stream")},sha256 ${encode(hash)}`,
        });
        sessionStorage.setItem(this.key, this.path);
      }
    }
    signal.throwIfAborted();
    const url = this.path;
    const state = await api.request<Status>({ url: url + "/status", signal });
    if (state.status === "completed") {
      this.clear();
      if (!state.file) throw new Error("Файл удалён. Выберите файл заново.");
      return state.file;
    }
    if (
      !["uploading", "uploaded"].includes(state.status) ||
      state.total_bytes !== file.size ||
      !Number.isSafeInteger(state.max_chunk_size) ||
      state.max_chunk_size < 1 ||
      !Number.isSafeInteger(state.uploaded_bytes) ||
      state.uploaded_bytes < 0 ||
      state.uploaded_bytes > file.size
    )
      throw new Error("Сессия завершена. Выберите файл заново.");
    let offset = state.uploaded_bytes;
    progress(Math.floor((offset * 100) / file.size));
    while (offset < file.size) {
      const end = Math.min(offset + state.max_chunk_size, file.size);
      await api.request({
        url,
        method: "PATCH",
        signal,
        data: file.slice(offset, end),
        timeout: 120000,
        headers: {
          ...tus,
          "Upload-Offset": String(offset),
          "Content-Type": "application/offset+octet-stream",
        },
      });
      signal.throwIfAborted();
      offset = end;
      progress(Math.floor((offset * 100) / file.size));
    }
    checking();
    const result = await api.request<FileResponseDTO>({
      url: url + "/complete",
      method: "POST",
      signal,
      timeout: 120000,
    });
    this.clear();
    return result;
  }
}

export function uploadFailure(error: unknown) {
  if (!isAxiosError(error))
    return {
      error: error instanceof Error ? error.message : "Ошибка загрузки",
    };
  switch (error.response?.status) {
    case 401:
    case 403:
      return { error: "Нет прав на загрузку." };
    case 404:
    case 410:
      return { error: "Сессия истекла. Выберите файл заново." };
    case 413:
      return {
        error:
          "Недостаточно места или превышен лимит размера. Выберите файл меньше.",
      };
    case 400:
    case 415:
    case 422:
      return { error: "Проверьте формат и содержимое файла." };
    case 429:
      return { error: "Слишком много загрузок. Повторите позже.", retry: true };
    default:
      return {
        error: "Передача прервана. Повторите с сохранённого места.",
        retry: true,
      };
  }
}

import { isAxiosError } from "axios";
import { tokenStorage } from "@/src/shared/api/utils/cookie-store";
import { api } from "@/src/shared/api";

export type Operation =
  | "transcription"
  | "presentation"
  | "summary"
  | "document"
  | "inspect";
export interface Job {
  status: "not_requested" | "pending" | "processing" | "done" | "failed";
  task_id?: string | null;
  error_code?: string | null;
  error?: string | null;
  result?: {
    artifact_id?: string;
    language?: string;
    segment_count?: number;
  } | null;
}

export function operationFor(name: string) {
  if (/\.(mp4|webm|avi|mov|mp3|wav)$/i.test(name)) return "transcription";
  if (/\.pptx$/i.test(name)) return "presentation";
  if (/\.(txt|md|pdf|docx?|jpe?g|png)$/i.test(name)) return "document";
}

// No file-based status endpoint exists for inspection. Keep only its UUID in this tab.
function inspectionId(id: number, task?: string | null) {
  try {
    const key = `inspection:${tokenStorage.getSessionId()}:${id}`;
    if (task === null) sessionStorage.removeItem(key);
    else if (task) sessionStorage.setItem(key, task);
    const value = sessionStorage.getItem(key);
    return value && /^[0-9a-f-]{36}$/i.test(value) ? value : undefined;
  } catch {
    return undefined;
  }
}

export async function getStatus(
  id: number,
  kind: Operation,
  signal: AbortSignal,
  inspection?: string,
): Promise<Job> {
  if (kind === "inspect") {
    inspection ??= inspectionId(id);
    if (!inspection) return { status: "not_requested" };
  }
  try {
    return await api.request<Job>({
      url: kind === "inspect" ? `/jobs/${inspection}` : `/files/${id}/${kind}`,
      signal,
    });
  } catch (error) {
    if (
      kind === "inspect" &&
      isAxiosError(error) &&
      error.response?.status === 404
    ) {
      inspectionId(id, null);
      return { status: "not_requested" };
    }
    if (
      kind === "document" &&
      isAxiosError(error) &&
      error.response?.status === 404 &&
      error.response.data?.detail === "Extraction has not been requested"
    )
      return { status: "not_requested" };
    throw error;
  }
}

export async function enqueue(id: number, kind: Operation, job: Job) {
  const retry =
    job.status === "failed" &&
    job.task_id &&
    job.error_code !== "cache_missing";
  const url = retry
    ? `/jobs/${job.task_id}/retry`
    : kind === "inspect"
      ? `/jobs/files/${id}/inspect`
      : `/files/${id}/${kind}`;
  const next = await api.request<Job>({ url, method: "POST" });
  if (kind === "inspect") inspectionId(id, next.task_id);
  return next;
}

export function readCaptions(id: number, signal: AbortSignal) {
  return api.request<Blob>({
    url: `/files/${id}/transcription/subtitles.vtt`,
    responseType: "blob",
    signal,
  });
}

export function resultUnavailable(error: unknown) {
  return (
    isAxiosError(error) && [404, 409].includes(error.response?.status ?? 0)
  );
}

export async function download(id: number, format: "srt" | "vtt" | "pdf") {
  const pdf = format === "pdf";
  const path = pdf
    ? "presentation/pdf"
    : `transcription/subtitles.${format}?download=true`;
  const blob = await api.request<Blob>({
    url: `/files/${id}/${path}`,
    responseType: "blob",
  });
  const expected = {
    pdf: "application/pdf",
    vtt: "text/vtt",
    srt: "application/x-subrip",
  };
  if (blob.type.split(";")[0] !== expected[format])
    throw new Error("Неожиданный формат файла");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `${pdf ? "presentation" : "transcription"}-${id}.${format}`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

interface Section {
  title: string;
  summary: string;
  key_points: string[];
}
export type Result =
  | string
  | { segments: { start: number; text: string }[]; text: string }
  | (Section & { chapters: (Section & { start: number })[] });
export function loadResult(id: number, kind: Operation, signal: AbortSignal) {
  return api.request<Result>({
    url: `/files/${id}/${kind}/result`,
    responseType: kind === "document" ? "text" : "json",
    signal,
  });
}

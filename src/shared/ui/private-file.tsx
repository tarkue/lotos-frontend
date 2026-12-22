"use client";

import { useEffect, useState, type ImgHTMLAttributes } from "react";
import { readFile } from "../api/file";
import { getApiErrorMessage } from "../api";
import { toast } from "./toast";

export async function downloadFile(file: {
  id: number;
  original_filename: string;
}) {
  try {
    const blob = await readFile(file.id);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = file.original_filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  } catch (error) {
    toast({
      title: "Не удалось скачать файл",
      description: getApiErrorMessage(error),
      variant: "error",
    });
  }
}

export function useFileUrl(id?: number, attempt = 0) {
  const [result, setResult] = useState<{
    id: number;
    url: string;
    attempt: number;
  }>();
  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    let url = "";
    const timer = setTimeout(() => {
      readFile(id, controller.signal)
        .then((blob) => {
          if (controller.signal.aborted) return;
          url = URL.createObjectURL(blob);
          setResult({ id, attempt, url });
        })
        .catch(() => {
          if (!controller.signal.aborted) setResult({ id, attempt, url: "" });
        });
    }, 0);
    return () => {
      clearTimeout(timer);
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, attempt]);
  return result && result.id === id && result.attempt === attempt
    ? result.url
    : undefined;
}

export function FileImage({
  src,
  alt,
  ...props
}: ImgHTMLAttributes<HTMLImageElement>) {
  // Never forward credentials to a URL supplied in course content.
  const path = typeof src === "string" ? src : "";
  const match = /^\/api\/files\/([1-9]\d*)\/download$/.exec(path);
  const id = match ? Number(match[1]) : undefined;
  const url = useFileUrl(Number.isSafeInteger(id) ? id : undefined);
  const [failed, setFailed] = useState<string>();
  // Legacy download links can include stale credentials. Never render them as public URLs.
  const source = match ? url : isFilePath(path) ? "" : path;
  if (
    !source ||
    source === failed ||
    (!/^(blob:|https?:\/\/|data:image\/)/i.test(source) &&
      !/^(?![\s/]*[/\\]{2})(?![^/?#]*:)[^\\]+$/.test(source))
  )
    return !props.className && (source === "" || source === failed) ? (
      <span role="status">{alt || "Изображение"} · недоступно</span>
    ) : (
      <span
        className={`block bg-base-sunken ${props.className ?? ""}`}
        aria-hidden="true"
      />
    );
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      {...props}
      alt={alt ?? ""}
      src={source}
      referrerPolicy="no-referrer"
      onError={() => setFailed(source)}
    />
  );
}

function isFilePath(path: string) {
  try {
    const { pathname } = new URL(path, "https://localhost");
    return /^\/(?:api\/files(?:\/|$)|files\/\d+\/download(?:\/|$))/i.test(
      decodeURIComponent(pathname),
    );
  } catch {
    return true;
  }
}

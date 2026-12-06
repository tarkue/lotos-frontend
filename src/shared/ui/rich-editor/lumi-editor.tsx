"use client";

import { useEffect, useState } from "react";
import { api } from "../../api";
import { Button } from "../button";
import {
  lumiContentIdPattern,
  type H5pContent,
} from "../markdown-content/h5p-value";
import { useH5pFrameHeight } from "../markdown-content/h5p-frame-height";
import { lumiFrameUrl } from "../markdown-content/lumi-url";

type LumiContent = Extract<H5pContent, { type: "lumi" }>;

export function LumiEditor({
  courseId,
  contentId,
  onSaved,
}: {
  courseId?: number;
  contentId?: string;
  onSaved: (activity: LumiContent) => void;
}) {
  const [source, setSource] = useState<URL>();
  const { frame, height } = useH5pFrameHeight(source?.href, 280);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!source) return;
    function receive(event: MessageEvent) {
      if (
        event.origin !== source?.origin ||
        event.source !== frame.current?.contentWindow
      )
        return;
      const data = event.data;
      if (data?.type === "lotos:h5p:close") {
        setSource(undefined);
        return;
      }
      if (
        data?.type !== "lotos:h5p:saved" ||
        typeof data.contentId !== "string" ||
        !lumiContentIdPattern.test(data.contentId)
      )
        return;
      onSaved({
        type: "lumi",
        id: data.contentId,
        title:
          typeof data.title === "string" ? data.title.trim().slice(0, 120) : "",
      });
      setSource(undefined);
    }
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, [frame, onSaved, source]);

  async function open() {
    if (!courseId || loading) return;
    setLoading(true);
    setError(false);
    try {
      const { ticket } = await api.h5p.editorSession(courseId, contentId);
      const url = lumiFrameUrl(ticket);
      if (!url) throw new Error("Lumi origin is unavailable");
      setSource(url);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  if (source) {
    return (
      <iframe
        ref={frame}
        style={{ height }}
        title="Редактор Lumi H5P"
        sandbox="allow-scripts allow-same-origin allow-forms allow-presentation"
        referrerPolicy="no-referrer"
        src={source.href}
        className="block max-h-[min(65dvh,38rem)] w-full rounded-lg border border-base-border"
      />
    );
  }

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="muted"
        disabled={!courseId || loading}
        onClick={open}
      >
        {loading ? "Открываем Lumi…" : "Открыть редактор Lumi"}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-red">
          Не удалось открыть редактор Lumi.
        </p>
      )}
    </div>
  );
}

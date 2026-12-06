"use client";

import { useEffect, useState } from "react";
import { api } from "../../api";
import { Button } from "../button";
import {
  lumiContentIdPattern,
  type H5pContent,
} from "../markdown-content/h5p-value";
import { useH5pFrameSource } from "../markdown-content/h5p-frame-source";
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
  const [opened, setOpened] = useState(true);
  const { src, loading, failed, retry } = useH5pFrameSource({
    enabled: opened && Boolean(courseId),
    key: JSON.stringify([courseId, contentId]),
    async resolveSource() {
      if (!courseId) return;
      const { ticket } = await api.h5p.editorSession(courseId, contentId);
      return lumiFrameUrl(ticket)?.href;
    },
  });
  const { frame, height } = useH5pFrameHeight(src, 280);

  useEffect(() => {
    if (!src) return;
    const origin = new URL(src).origin;
    function receive(event: MessageEvent) {
      if (
        event.origin !== origin ||
        event.source !== frame.current?.contentWindow
      )
        return;
      const data = event.data;
      if (data?.type === "lotos:h5p:close") {
        setOpened(false);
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
      setOpened(false);
    }
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, [frame, onSaved, src]);

  if (src) {
    return (
      <iframe
        ref={frame}
        style={{ height }}
        title="Редактор Lumi H5P"
        sandbox="allow-scripts allow-same-origin allow-forms allow-presentation"
        referrerPolicy="no-referrer"
        src={src}
        className="block max-h-[min(65dvh,38rem)] w-full border-0"
      />
    );
  }

  return (
    <div className="space-y-2">
      {loading ? (
        <p role="status">Открываем редактор Lumi…</p>
      ) : (
        <Button
          type="button"
          variant="muted"
          disabled={!courseId}
          onClick={() => {
            setOpened(true);
            retry();
          }}
        >
          {failed ? "Повторить" : "Открыть редактор Lumi"}
        </Button>
      )}
      {failed && (
        <p role="alert" className="text-sm text-red">
          Не удалось открыть редактор Lumi.
        </p>
      )}
    </div>
  );
}

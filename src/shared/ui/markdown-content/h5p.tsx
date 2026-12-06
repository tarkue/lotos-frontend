"use client";

import { useState } from "react";
import { api } from "../../api";
import { useH5pFrameHeight } from "./h5p-frame-height";
import { lumiFrameUrl } from "./lumi-url";
import { Button } from "../button";

import type { H5pContent } from "./h5p-value";

function playerUrl(activity: Exclude<H5pContent, { type: "lumi" }>) {
  try {
    const origin = new URL(process.env.NEXT_PUBLIC_H5P_PLAYER_ORIGIN || "");
    const loopback = ["localhost", "127.0.0.1", "[::1]"];
    const local =
      loopback.includes(origin.hostname) &&
      loopback.includes(window.location.hostname);
    if (local && origin.hostname === window.location.hostname) {
      origin.hostname =
        origin.hostname === "localhost" ? "127.0.0.1" : "localhost";
    }
    if (
      origin.hostname === window.location.hostname ||
      origin.username ||
      origin.password ||
      origin.pathname !== "/" ||
      origin.search ||
      origin.hash ||
      !(origin.protocol === "https:" || (origin.protocol === "http:" && local))
    )
      return;

    const frameOptions = new URLSearchParams({
      parentOrigin: window.location.origin,
    });
    if (activity.type === "package") {
      origin.searchParams.set("id", activity.id);
    } else {
      frameOptions.set("activity", JSON.stringify(activity));
    }
    origin.hash = frameOptions.toString();
    return origin.href;
  } catch {
    return;
  }
}

export function H5pActivity({
  activity,
  context,
}: {
  activity: H5pContent;
  context?: { courseId: number; homeworkId: number };
}) {
  const label =
    activity.type === "package"
      ? activity.id
      : activity.type === "lumi"
        ? activity.title || "Lumi H5P"
        : "Верно / неверно";
  const [src, setSrc] = useState<string>();
  const { frame, height } = useH5pFrameHeight(src, 200);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function open() {
    setLoading(true);
    setError("");
    try {
      if (activity.type === "lumi" && context) {
        const { ticket } = await api.h5p.playerSession(
          context.courseId,
          context.homeworkId,
          activity.id,
        );
        const url = lumiFrameUrl(ticket);
        if (!url) throw new Error();
        setSrc(url.href);
      } else if (activity.type !== "lumi") {
        const url = playerUrl(activity);
        if (!url) throw new Error();
        setSrc(url);
      }
    } catch {
      setError("Не удалось открыть упражнение. Обратитесь к преподавателю.");
    } finally {
      setLoading(false);
    }
  }
  return (
    <section className="my-3 overflow-hidden rounded-xl border border-base-border">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-base-raised p-3">
        <div>
          <strong>Упражнение H5P</strong>
          <div className="text-sm text-dark-gray">{label}</div>
        </div>
        {!src && (activity.type !== "lumi" || context) && (
          <Button
            type="button"
            variant="ghost"
            disabled={loading}
            onClick={open}
          >
            {loading ? "Открываем…" : "Открыть упражнение"}
          </Button>
        )}
      </div>
      {error && (
        <p role="status" className="p-3">
          {error}
        </p>
      )}
      {src && (
        <iframe
          ref={frame}
          style={{ height }}
          title={`Упражнение H5P — ${label}`}
          src={src}
          sandbox={
            activity.type === "lumi"
              ? "allow-scripts allow-same-origin allow-presentation"
              : "allow-scripts allow-same-origin"
          }
          allowFullScreen={activity.type === "lumi"}
          referrerPolicy="no-referrer"
          className="block max-h-[min(65dvh,34rem)] w-full"
        />
      )}
      <div className="px-3 py-2 text-sm text-dark-gray">
        Для самопроверки. Баллы остаются в упражнении.
      </div>
    </section>
  );
}

"use client";

import { useState } from "react";
import { api } from "../../api";
import { useH5pFrameSource } from "./h5p-frame-source";
import { useH5pFrameHeight } from "./h5p-frame-height";
import { lumiFrameUrl } from "./lumi-url";
import { Button } from "../button";

import { h5pSource, type H5pContent } from "./h5p-value";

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
  autoOpen = true,
}: {
  activity: H5pContent;
  context?: { courseId: number; homeworkId: number };
  autoOpen?: boolean;
}) {
  const label =
    activity.type === "package"
      ? activity.id
      : activity.type === "lumi"
        ? activity.title || "Lumi H5P"
        : "Верно / неверно";
  const [opened, setOpened] = useState(autoOpen);
  const canOpen = activity.type !== "lumi" || Boolean(context);
  const { src, loading, failed, retry } = useH5pFrameSource({
    enabled: opened && canOpen,
    key: JSON.stringify([
      h5pSource(activity),
      context?.courseId,
      context?.homeworkId,
    ]),
    async resolveSource() {
      if (activity.type !== "lumi") return playerUrl(activity);
      if (!context || !lumiFrameUrl()) return;
      const { ticket } = await api.h5p.playerSession(
        context.courseId,
        context.homeworkId,
        activity.id,
      );
      return ticket ? lumiFrameUrl(ticket)?.href : undefined;
    },
  });
  const { frame, height } = useH5pFrameHeight(src, 200);

  return (
    <section className="my-3 min-w-0 rounded-xl [overflow-wrap:anywhere] border border-base-border">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-t-xl bg-base-raised p-3">
        <div>
          <strong>Упражнение H5P</strong>
          <div className="text-sm text-dark-gray">{label}</div>
        </div>
        {loading && <span role="status">Открываем упражнение…</span>}
        {canOpen && !loading && !src && (
          <Button
            type="button"
            variant="secondary"
            className="max-w-full whitespace-normal h-auto min-h-11 px-3 py-2"
            onClick={() => {
              setOpened(true);
              retry();
            }}
          >
            {failed ? "Повторить" : "Открыть упражнение"}
          </Button>
        )}
      </div>
      {failed && (
        <p role="alert" className="p-3">
          Не удалось открыть упражнение.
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

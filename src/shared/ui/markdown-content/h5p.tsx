"use client";

import { useState } from "react";
import { Button } from "../button";

import type { H5pContent } from "./h5p-value";

function playerUrl(activity: H5pContent) {
  try {
    const origin = new URL(process.env.NEXT_PUBLIC_H5P_PLAYER_ORIGIN || "");
    const loopback = ["localhost", "127.0.0.1", "[::1]"];
    const local =
      loopback.includes(origin.hostname) &&
      loopback.includes(window.location.hostname);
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

    if (activity.type === "package") {
      origin.searchParams.set("id", activity.id);
    } else {
      origin.hash = new URLSearchParams({
        activity: JSON.stringify(activity),
      }).toString();
    }
    return origin.href;
  } catch {
    return;
  }
}

export function H5pActivity({ activity }: { activity: H5pContent }) {
  const label = activity.type === "package" ? activity.id : "Верно / неверно";
  const [src, setSrc] = useState<string | null>();
  return (
    <section className="my-3 overflow-hidden rounded-xl border border-base-border">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-base-raised p-3">
        <div>
          <strong>Упражнение H5P</strong>
          <div className="text-sm text-dark-gray">{label}</div>
        </div>
        {!src && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setSrc(playerUrl(activity) ?? null);
            }}
          >
            Открыть упражнение
          </Button>
        )}
      </div>
      {src === null && (
        <p role="status" className="p-3">
          Проигрыватель не настроен. Обратитесь к преподавателю.
        </p>
      )}
      {src && (
        <iframe
          title={`Упражнение H5P — ${label}`}
          src={src}
          sandbox="allow-scripts allow-same-origin"
          referrerPolicy="no-referrer"
          className="block h-[min(65vh,34rem)] w-full"
        />
      )}
      <div className="px-3 py-2 text-sm text-dark-gray">
        Для самопроверки. Баллы остаются в упражнении.
      </div>
    </section>
  );
}

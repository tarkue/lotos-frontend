"use client";

import { useState } from "react";
import { Button } from "../button";

import { activityIdPattern } from "./activity-id";

function playerUrl(id: string) {
  if (!activityIdPattern.test(id)) return;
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

    origin.searchParams.set("id", id);
    return origin.href;
  } catch {
    return;
  }
}

export function H5pActivity({ id }: { id: string }) {
  const [src, setSrc] = useState<string | null>();
  return (
    <section className="my-3 overflow-hidden rounded-xl border border-base-border">
      <div className="flex flex-wrap items-center justify-between gap-2 bg-base-raised p-3">
        <div>
          <strong>Упражнение H5P</strong>
          <div className="text-sm text-dark-gray">{id}</div>
        </div>
        {!src && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setSrc(playerUrl(id) ?? null);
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
          title={`Упражнение H5P — ${id}`}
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

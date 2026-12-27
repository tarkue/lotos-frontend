"use client";

import { useRef } from "react";
import { notFound, useServerInsertedHTML } from "next/navigation";
import { Endpoint } from "@/src/shared/models/endpoint-enum";

// Next renders an empty error document for a dynamic notFound(). Register the
// plain fallback before throwing. The client replaces the document on startup.
export function SettingsNotFound() {
  const inserted = useRef(false);
  useServerInsertedHTML(() => {
    if (inserted.current) return null;
    inserted.current = true;
    return (
      <main
        lang="ru"
        style={{
          fontFamily: "system-ui, sans-serif",
          padding: "2rem 1rem",
          textAlign: "center",
        }}
      >
        <p style={{ fontSize: "3rem", margin: 0 }}>404</p>
        <h1 style={{ fontSize: "1.5rem" }}>Страница не найдена</h1>
        <a
          data-settings-404-exit=""
          href={Endpoint.ALL_COURSES}
          style={{ display: "inline-block", lineHeight: "44px" }}
        >
          В каталог курсов
        </a>
      </main>
    );
  });
  return notFound();
}

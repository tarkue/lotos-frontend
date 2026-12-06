"use client";

import { useState } from "react";
import { Button } from "../button";
import { BlockList, type BlockRange } from "./block-list";
import { MarkdownField, type RichEditorProps } from "./markdown-field";

export function RichEditor(props: RichEditorProps) {
  const { value, onChange, label, allowH5p, maxLength } = props;
  const [view, setView] = useState<"source" | "blocks" | BlockRange>("source");
  if (view === "blocks") {
    function append() {
      const separator = value && !value.endsWith("\n\n") ? "\n\n" : "";
      if (maxLength && value.length + separator.length >= maxLength) return;
      onChange(value + separator);
      setView({ start: value.length + separator.length, suffixLength: 0 });
    }
    return (
      <section
        aria-label={label}
        className="min-w-0 w-full rounded-xl border border-base-border bg-white text-black"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-base-border p-2">
          <strong className="px-1 text-sm">{label}</strong>
          <Button
            type="button"
            size="small"
            variant="ghost"
            onClick={() => setView("source")}
          >
            Весь Markdown
          </Button>
        </div>
        <BlockList value={value} allowH5p={allowH5p} edit={setView} />
        <div className="p-2">
          <Button
            type="button"
            size="small"
            variant="ghost"
            disabled={maxLength !== undefined && value.length + 2 >= maxLength}
            onClick={append}
          >
            ＋ Добавить блок
          </Button>
        </div>
      </section>
    );
  }

  const range = typeof view === "object" ? view : undefined;
  const end = range ? value.length - range.suffixLength : value.length;
  const blockText = range ? value.slice(range.start, end) : value;
  return (
    <MarkdownField
      key={range ? `block-${range.start}` : "source"}
      {...props}
      value={blockText}
      maxLength={
        maxLength !== undefined && range
          ? maxLength - range.start - range.suffixLength
          : maxLength
      }
      onChange={(text) =>
        onChange(
          range ? value.slice(0, range.start) + text + value.slice(end) : text,
        )
      }
      navigation={
        <Button
          type="button"
          size="small"
          variant="ghost"
          onClick={() => setView("blocks")}
        >
          {range ? "К блокам" : "По блокам"}
        </Button>
      }
    />
  );
}

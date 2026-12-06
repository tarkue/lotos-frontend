"use client";

import { useState } from "react";
import { Button } from "../button";
import { Icon } from "../icon";
import { Typography } from "../typography";
import { BlockList, type BlockRange } from "./block-list";
import { MarkdownField, type RichEditorProps } from "./markdown-field";

type SelectedBlock = BlockRange & {
  snapshot: string;
  separator?: string;
  autoFocus?: boolean;
};

export function RichEditor(props: RichEditorProps) {
  const { value, onChange, label, allowH5p, maxLength } = props;
  const [sourceMode, setSourceMode] = useState(false);
  const [selected, setSelected] = useState<SelectedBlock | null>(() =>
    value ? null : { start: 0, suffixLength: 0, separator: "", snapshot: "" },
  );

  if (sourceMode) {
    return (
      <MarkdownField
        {...props}
        compact={false}
        navigation={
          <Button
            type="button"
            size="small"
            variant="muted"
            onClick={() => setSourceMode(false)}
          >
            К блокам
          </Button>
        }
      />
    );
  }

  const separator = value && !value.endsWith("\n\n") ? "\n\n" : "";
  const roomToAppend =
    maxLength === undefined || value.length + separator.length < maxLength;
  const start = selected?.start ?? 0;
  const end = value.length - (selected?.suffixLength ?? 0);
  const before = value.slice(0, start);
  const after = value.slice(end);
  const joiner = selected?.separator ?? "";
  const blockText = value.slice(start, end).slice(joiner.length);

  const editor = selected && (
    <MarkdownField
      key={start}
      {...props}
      label="Текст блока"
      rows={Math.min(props.rows ?? 3, 3)}
      focusOnMount={selected.autoFocus}
      value={blockText}
      maxLength={
        maxLength === undefined
          ? undefined
          : maxLength - before.length - after.length - joiner.length
      }
      onChange={(text) =>
        onChange(before + (text ? joiner + text : "") + after)
      }
      navigation={
        <Button
          type="button"
          size="small"
          variant="muted"
          onClick={() => setSelected(null)}
        >
          Готово
        </Button>
      }
    />
  );

  return (
    <section
      aria-label={label}
      className="w-full min-w-0 rounded-xl border border-base-border bg-base text-black"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-base-border px-3 py-2">
        <Typography.Body bold>{label}</Typography.Body>
        <Button
          type="button"
          size="small"
          variant="ghost"
          onClick={() => {
            setSelected(null);
            setSourceMode(true);
          }}
        >
          Markdown
        </Button>
      </div>
      <div className="space-y-3 p-3">
        <BlockList
          value={selected?.snapshot ?? value}
          allowH5p={allowH5p}
          activeStart={
            selected?.separator === undefined ? selected?.start : undefined
          }
          editor={editor}
          maxLength={maxLength}
          onChange={onChange}
          edit={(range) =>
            setSelected({ ...range, snapshot: value, autoFocus: true })
          }
        />
        {selected?.separator !== undefined && editor}
        {!selected && (
          <Button
            type="button"
            size="small"
            variant="muted"
            disabled={!roomToAppend}
            onClick={() =>
              setSelected({
                start: value.length,
                suffixLength: 0,
                separator,
                snapshot: value,
                autoFocus: true,
              })
            }
          >
            <Icon glyph="add" size="16" color="dark-gray" />
            Добавить блок
          </Button>
        )}
      </div>
    </section>
  );
}

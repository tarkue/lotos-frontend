"use client";

import { useState } from "react";
import { cn } from "@/src/shared/libs/utils";
import { Button } from "../button";
import { Icon } from "../icon";
import { Typography } from "../typography";
import { h5pSource, parseH5p } from "../markdown-content/h5p-value";
import { H5pEditor } from "./h5p-editor";
import { BlockList, type BlockRange } from "./block-list";
import { MarkdownField, type RichEditorProps } from "./markdown-field";

type SelectedBlock = BlockRange & {
  snapshot: string;
  separator?: string;
  autoFocus?: boolean;
  h5p?: string;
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

  function splitBlock(left: string, right: string) {
    if (!left.trim()) return false;
    const committed = before + joiner + left;
    const separator = committed.endsWith("\n") ? "\n" : "\n\n";
    const remainder =
      after && !/^\r?\n[ \t]*\r?\n/.test(after) ? "\n" + after : after;
    const next = committed + (right ? separator + right : "") + remainder;
    if (maxLength !== undefined && next.length > maxLength) return false;

    onChange(next);
    setSelected({
      start: committed.length,
      suffixLength: remainder.length,
      separator,
      snapshot: committed + remainder,
      autoFocus: true,
    });
    return true;
  }

  const editor =
    selected &&
    (selected.h5p !== undefined ? (
      <H5pEditor
        key={start}
        initial={parseH5p(selected.h5p)}
        applyLabel="Обновить упражнение"
        maxBlockLength={
          maxLength === undefined
            ? undefined
            : maxLength - before.length - after.length
        }
        onCancel={() => setSelected(null)}
        onApply={(activity) => {
          onChange(before + "```h5p\n" + h5pSource(activity) + "\n```" + after);
          setSelected(null);
        }}
      />
    ) : (
      <MarkdownField
        key={start}
        {...props}
        label="Текст блока"
        inline
        rows={1}
        focusOnMount={selected.autoFocus}
        onSplit={splitBlock}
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
            variant="ghost"
            aria-label="Готово"
            title="Готово"
            className="h-9 w-9 rounded-lg hover:bg-base-raised"
            onClick={() => setSelected(null)}
          >
            <Icon glyph="done" size="16" color="dark-gray" />
          </Button>
        }
      />
    ));

  return (
    <section
      aria-label={label}
      className={cn("w-full min-w-0 text-black", props.compact && "px-2 py-1")}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 pb-1">
        <Typography.Body bold className="text-dark-gray">
          {label}
        </Typography.Body>
        <Button
          type="button"
          size="small"
          variant="ghost"
          aria-label="Markdown"
          title={props.compact ? "Markdown" : undefined}
          className={
            props.compact
              ? "h-9 w-9 rounded-md hover:bg-base-raised"
              : undefined
          }
          onClick={() => {
            setSelected(null);
            setSourceMode(true);
          }}
        >
          {props.compact ? (
            <Icon glyph="text" size="16" color="dark-gray" />
          ) : (
            "Markdown"
          )}
        </Button>
      </div>
      <div className="min-w-0 space-y-1">
        <BlockList
          value={selected?.snapshot ?? value}
          allowH5p={allowH5p}
          activeStart={
            selected?.separator === undefined ? selected?.start : undefined
          }
          insertAt={
            selected?.separator !== undefined ? selected.start : undefined
          }
          editor={editor}
          maxLength={maxLength}
          onChange={onChange}
          edit={(range, h5p) =>
            setSelected({ ...range, h5p, snapshot: value, autoFocus: true })
          }
        />
        {!selected && (
          <Button
            type="button"
            size="small"
            variant="ghost"
            aria-label="Добавить блок"
            title={props.compact ? "Добавить блок" : undefined}
            className={cn(
              "rounded-md text-dark-gray hover:bg-base-raised",
              props.compact && "h-9 w-9",
            )}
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
            {!props.compact && "Добавить блок"}
          </Button>
        )}
      </div>
    </section>
  );
}

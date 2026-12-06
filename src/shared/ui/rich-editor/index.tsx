"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/src/shared/libs/utils";
import { Button } from "../button";
import { Icon } from "../icon";
import { TextAreaVariant } from "../textarea/variant";
import { Typography } from "../typography";
import { h5pSource, parseH5p } from "../markdown-content/h5p-value";
import { H5pEditor } from "./h5p-editor";
import { VisualTextBlock } from "./visual-text-block";
import type { Format } from "./commands";
import { BlockList, type BlockCaret, type BlockRange } from "./block-list";
import { ImageUpload } from "./image-upload";
import { canEditVisually, parseEditorBlocks } from "./block-parser";

/** Controlled Markdown editor for lesson and assessment content. */
export interface RichEditorProps {
  value: string;
  onChange: (value: string) => void;
  label: string;
  rows?: number;
  allowH5p?: boolean;
  h5pCourseId?: number;
  showExistingH5p?: boolean;
  maxLength?: number;
  compact?: boolean;
}

type SelectedBlock = BlockRange & {
  snapshot: string;
  revision?: number;
  caret?: BlockCaret;
  verticalCaret?: { left: number; edge: "start" | "end" };
  separator?: string;
  autoFocus?: boolean;
  h5p?: string;
  surrounding?: { left: string; right: string };
  panel?: "image" | "h5p";
};

export function RichEditor(props: RichEditorProps) {
  const { value, onChange, label, allowH5p, maxLength } = props;
  const [selected, setSelected] = useState<SelectedBlock | null>(() =>
    value
      ? null
      : {
          start: 0,
          suffixLength: 0,
          separator: "",
          snapshot: "",
          autoFocus: true,
        },
  );

  const surface = useRef<HTMLElement>(null);
  const canLeaveBlock = Boolean(
    selected && !selected.panel && selected.h5p === undefined,
  );

  useEffect(() => {
    if (!canLeaveBlock) return;
    function finishOnOutsideClick(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !surface.current?.contains(event.target)
      ) {
        setSelected(null);
      }
    }
    document.addEventListener("pointerdown", finishOnOutsideClick, true);
    return () =>
      document.removeEventListener("pointerdown", finishOnOutsideClick, true);
  }, [canLeaveBlock]);

  const separator = value && !value.endsWith("\n\n") ? "\n\n" : "";
  const roomToAppend =
    maxLength === undefined || value.length + separator.length < maxLength;
  const start = selected?.start ?? 0;
  const end = value.length - (selected?.suffixLength ?? 0);
  const before = value.slice(0, start);
  const after = value.slice(end);
  const joiner = selected?.separator ?? "";
  const blockText = value.slice(start, end).slice(joiner.length);

  function splitBlock(left: string, right: string, following?: string) {
    if (!left.trim() && following === undefined) return false;
    const committed = before + (left ? joiner + left : "");
    const separator = left
      ? committed.endsWith("\n")
        ? "\n"
        : "\n\n"
      : joiner;
    const rest = following ? "\n\n" + following + after : after;
    const remainder =
      rest && !/^\r?\n[ \t]*\r?\n/.test(rest) ? "\n" + rest : rest;
    const next = committed + (right ? separator + right : "") + remainder;
    if (maxLength !== undefined && next.length > maxLength) return false;

    onChange(next);
    setSelected({
      start: committed.length,
      suffixLength: remainder.length,
      separator,
      snapshot: committed + remainder,
      revision: (selected?.revision ?? 0) + 1,
      autoFocus: true,
    });
    return true;
  }

  function focusNeighbour(
    block: ReturnType<typeof parseEditorBlocks>[number],
    snapshot: string,
    verticalCaret?: SelectedBlock["verticalCaret"],
  ) {
    const { node, start, end } = block;
    if (
      !canEditVisually(node) ||
      (node.type === "code" && node.lang === "h5p")
    ) {
      setSelected(null);
      requestAnimationFrame(() => {
        surface.current
          ?.querySelector<HTMLButtonElement>(
            `button[data-block-start="${start}"]`,
          )
          ?.focus();
      });
      return;
    }
    setSelected({
      start,
      suffixLength: snapshot.length - end,
      snapshot,
      autoFocus: true,
      verticalCaret,
    });
  }

  function removeEmptyBlock() {
    const previous = parseEditorBlocks(before).at(-1);
    if (!previous) return;
    const next = before.slice(0, previous.end) + after;
    onChange(next);
    focusNeighbour(previous, next);
  }

  function moveToNeighbour(direction: "up" | "down", left: number) {
    const neighbour =
      direction === "up"
        ? parseEditorBlocks(before).at(-1)
        : parseEditorBlocks(after, end)[0];
    if (neighbour) {
      focusNeighbour(neighbour, value, {
        left,
        edge: direction === "up" ? "end" : "start",
      });
    }
  }

  const blockLimit =
    maxLength === undefined
      ? undefined
      : maxLength - before.length - after.length - joiner.length;

  function updateBlock(text: string) {
    onChange(before + (text ? joiner + text : "") + after);
  }

  function openAdvanced(
    insertion: Format | "image" | "h5p",
    left: string,
    right: string,
  ) {
    if (!selected) return;
    if (typeof insertion === "string") {
      setSelected({
        ...selected,
        panel: insertion,
        surrounding: { left, right },
      });
      return;
    }
    const middle =
      insertion.before + insertion.sample + (insertion.after ?? "");
    const prefix = left ? left + "\n\n" : "";
    const suffix = right ? "\n\n" + right : "";
    if (
      blockLimit !== undefined &&
      (prefix + middle + suffix).length > blockLimit
    )
      return;
    const snapshot = before + joiner + prefix + middle + suffix + after;
    const insertionStart = before.length + joiner.length + prefix.length;
    // Adjacent lists of the same type can parse as one block.
    const containingBlock = parseEditorBlocks(snapshot).find(
      ({ start, end }) => start <= insertionStart && insertionStart < end,
    );
    onChange(snapshot);
    setSelected({
      start: containingBlock?.start ?? insertionStart,
      suffixLength: containingBlock
        ? snapshot.length - containingBlock.end
        : suffix.length + after.length,
      snapshot,
      revision: (selected.revision ?? 0) + 1,
      autoFocus: true,
    });
  }

  function insertMedia(media: string) {
    const { left, right } = selected?.surrounding ?? { left: "", right: "" };
    const text = [left, media, right].filter(Boolean).join("\n\n");
    if (blockLimit !== undefined && text.length > blockLimit) return false;
    updateBlock(text);
    setSelected(null);
    return true;
  }

  function cancelMedia() {
    setSelected((block) =>
      block
        ? {
            ...block,
            panel: undefined,
            surrounding: undefined,
            autoFocus: true,
          }
        : null,
    );
  }

  const editor = selected
    ? (handle?: ReactNode) =>
        selected.panel === "image" ? (
          <ImageUpload onInsert={insertMedia} onCancel={cancelMedia} />
        ) : selected.panel === "h5p" ? (
          <H5pEditor
            courseId={props.h5pCourseId}
            applyLabel="Вставить упражнение"
            maxBlockLength={
              blockLimit === undefined
                ? undefined
                : blockLimit -
                  [selected.surrounding?.left, selected.surrounding?.right]
                    .filter(Boolean)
                    .reduce(
                      (length, text) => length + (text?.length ?? 0) + 2,
                      0,
                    )
            }
            onCancel={cancelMedia}
            onApply={(activity) =>
              insertMedia("```h5p\n" + h5pSource(activity) + "\n```")
            }
          />
        ) : selected.h5p !== undefined ? (
          <H5pEditor
            courseId={props.h5pCourseId}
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
              onChange(
                before + "```h5p\n" + h5pSource(activity) + "\n```" + after,
              );
              setSelected(null);
            }}
          />
        ) : (
          <VisualTextBlock
            key={`${start}:${selected.revision ?? 0}`}
            label="Текст блока"
            handle={handle}
            focusOnMount={selected.autoFocus}
            value={blockText}
            allowH5p={allowH5p}
            maxLength={blockLimit}
            onChange={updateBlock}
            onSplit={splitBlock}
            onBackspace={removeEmptyBlock}
            onMoveVertically={moveToNeighbour}
            onAdvanced={openAdvanced}
            caret={selected.caret}
            verticalCaret={selected.verticalCaret}
            onFinish={() => setSelected(null)}
          />
        )
    : undefined;

  function getLiveStart(snapshotStart: number) {
    if (
      !selected ||
      snapshotStart < selected.start ||
      (snapshotStart === selected.start && selected.separator === undefined)
    )
      return snapshotStart;
    return snapshotStart + value.length - selected.snapshot.length;
  }

  return (
    <section
      ref={surface}
      aria-label={label}
      className={cn("w-full min-w-0 text-black", props.compact && "px-2 py-1")}
    >
      <div className="px-1 pb-2">
        <Typography.Body bold className="text-dark-gray">
          {label}
        </Typography.Body>
      </div>
      <div
        className={cn(
          TextAreaVariant(),
          "block min-w-0 focus-within:ring-1 focus-within:ring-inset focus-within:ring-primary",
          !props.compact &&
            (props.rows && props.rows >= 6 ? "min-h-40" : "min-h-24"),
          props.compact && "p-2",
          "pl-1",
        )}
      >
        <BlockList
          value={selected?.snapshot ?? value}
          liveValue={value}
          getLiveStart={getLiveStart}
          onFinish={() => setSelected(null)}
          lockActions={Boolean(selected?.panel || selected?.h5p !== undefined)}
          allowH5p={allowH5p || props.showExistingH5p}
          activeStart={
            selected?.separator === undefined ? selected?.start : undefined
          }
          insertAt={
            selected?.separator !== undefined ? selected.start : undefined
          }
          editor={editor}
          maxLength={maxLength}
          onChange={(next) => {
            onChange(next);
            setSelected(null);
          }}
          edit={(range, h5p, caret) => {
            if (selected?.panel || selected?.h5p !== undefined) return;
            const delta = selected
              ? value.length - selected.snapshot.length
              : 0;
            const followsActiveBlock =
              selected && range.start >= selected.start;
            setSelected({
              start: range.start + (followsActiveBlock ? delta : 0),
              suffixLength:
                range.suffixLength + (followsActiveBlock ? 0 : delta),
              h5p,
              snapshot: value,
              autoFocus: true,
              caret,
            });
          }}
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

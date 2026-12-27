"use client";

import { Redo2, Undo2 } from "lucide-react";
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
  panel?: "image";
};

export function RichEditor(props: RichEditorProps) {
  const { value, label, maxLength } = props;
  const [history, setHistory] = useState<{
    value: string;
    past: string[];
    future: string[];
  }>({ value, past: [], future: [] });
  const { past, future } =
    history.value === value ? history : { past: [], future: [] };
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

  function onChange(next: string) {
    if (next === value) return;
    setHistory({ value: next, past: [...past.slice(-99), value], future: [] });
    props.onChange(next);
  }

  function navigateHistory(redo: boolean) {
    const next = (redo ? future : past).at(-1);
    if (next === undefined) return;
    setHistory({
      value: next,
      past: redo ? [...past, value] : past.slice(0, -1),
      future: redo ? future.slice(0, -1) : [...future, value],
    });
    props.onChange(next);

    const active = selected && !selected.panel && selected.h5p === undefined;
    const blocks = active ? parseEditorBlocks(next) : [];
    const neighbour = active && blocks.find((block) => block.end > selected.start);
    if (neighbour) {
      focusNeighbour(neighbour, next, undefined, (selected.revision ?? 0) + 1);
    } else {
      setSelected(null);
      surface.current?.focus({ preventScroll: true });
    }
  }
  const canLeaveBlock = Boolean(
    selected && !selected.panel && selected.h5p === undefined,
  );

  useEffect(() => {
    if (!canLeaveBlock) return;
    function finishOnOutsideClick(event: MouseEvent) {
      const editorSurface = surface.current;
      if (editorSurface && !event.composedPath().includes(editorSurface))
        setSelected(null);
    }
    document.addEventListener("click", finishOnOutsideClick);
    return () =>
      document.removeEventListener("click", finishOnOutsideClick);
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

  function finishAtBlock(start: number) {
    setSelected(null);
    requestAnimationFrame(() => {
      const handle = surface.current?.querySelector<HTMLButtonElement>(
        `button[data-block-start="${start}"]`,
      );
      (handle ?? surface.current)?.focus();
    });
  }

  function focusNeighbour(
    block: ReturnType<typeof parseEditorBlocks>[number],
    snapshot: string,
    verticalCaret?: SelectedBlock["verticalCaret"],
    revision?: number,
  ) {
    const { node, start, end } = block;
    if (
      !canEditVisually(node) ||
      (node.type === "code" && node.lang === "h5p")
    ) {
      finishAtBlock(start);
      return;
    }
    setSelected({
      start,
      suffixLength: snapshot.length - end,
      snapshot,
      autoFocus: true,
      verticalCaret,
      revision,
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
    insertion: Format | "image",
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
            maxLength={blockLimit}
            onChange={updateBlock}
            onSplit={splitBlock}
            onBackspace={removeEmptyBlock}
            onMoveVertically={moveToNeighbour}
            onAdvanced={openAdvanced}
            caret={selected.caret}
            verticalCaret={selected.verticalCaret}
            onFinish={() => finishAtBlock(start)}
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
      tabIndex={-1}
      onKeyDownCapture={(event) => {
        const target = event.target;
        if (
          event.nativeEvent.isComposing ||
          !(target instanceof Element) ||
          target.closest("input, textarea, select") ||
          event.altKey ||
          event.metaKey === event.ctrlKey
        )
          return;
        const isUndo = event.code === "KeyZ" || event.key.toLowerCase() === "z";
        const isRedo =
          (isUndo && event.shiftKey) ||
          (event.ctrlKey && !event.shiftKey &&
            (event.code === "KeyY" || event.key.toLowerCase() === "y"));
        if (!isUndo && !isRedo) return;
        event.preventDefault();
        event.stopPropagation();
        navigateHistory(isRedo);
      }}
      className={cn("w-full min-w-0 text-black", props.compact && "px-2 py-1")}
    >
      <div className="flex min-h-8 items-center justify-between gap-2 px-1 pb-2">
        <Typography.Body bold className="text-dark-gray">
          {label}
        </Typography.Body>
        <div className="flex shrink-0 items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="none"
            className="size-7 rounded-md text-dark-gray any-pointer-coarse:size-11"
            disabled={!past.length}
            aria-label="Отменить действие"
            title="Отменить действие"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => navigateHistory(false)}
          >
            <Undo2 size={16} aria-hidden />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="none"
            className="size-7 rounded-md text-dark-gray any-pointer-coarse:size-11"
            disabled={!future.length}
            aria-label="Повторить действие"
            title="Повторить действие"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => navigateHistory(true)}
          >
            <Redo2 size={16} aria-hidden />
          </Button>
        </div>
      </div>
      <div
        className={cn(
          TextAreaVariant(),
          "block min-w-0",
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
          allowH5p={props.showExistingH5p}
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
              "rounded-md text-dark-gray hover:bg-base-raised any-pointer-coarse:min-h-11 any-pointer-coarse:min-w-11",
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

import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type KeyboardEvent,
  type DragEvent,
} from "react";
import { cn } from "@/src/shared/libs/utils";
import { Icon } from "../icon";
import { MarkdownContent } from "../markdown-content";
import { Button } from "../button";
import {
  BlockActions,
  pressedShortcut,
  type BlockAction,
} from "./block-actions";
import { textBlockFormats } from "./commands";

import { canEditVisually, parseEditorBlocks } from "./block-parser";

export interface BlockRange {
  start: number;
  suffixLength: number;
}

export interface BlockCaret {
  left: number;
  top: number;
  linkHref?: string;
  mathLatex?: string;
  image?: boolean;
}

const sourceOnly = new Set([
  "yaml",
  "definition",
  "footnoteDefinition",
  "html",
]);
const textFormats = [
  { label: "Обычный текст", before: "", sample: "" },
  ...textBlockFormats,
];

type Position = { index: number; after: boolean };

export function BlockList({
  value,
  liveValue,
  getLiveStart,
  onFinish,
  lockActions,
  allowH5p,
  edit,
  activeStart,
  insertAt,
  editor,
  maxLength,
  onChange,
}: {
  value: string;
  liveValue: string;
  getLiveStart: (start: number) => number;
  onFinish: () => void;
  lockActions: boolean;
  allowH5p?: boolean;
  edit: (range: BlockRange, h5p?: string, caret?: BlockCaret) => void;
  activeStart?: number;
  insertAt?: number;
  editor?: (handle?: ReactNode) => ReactNode;
  maxLength?: number;
  onChange: (value: string) => void;
}) {
  const blocks = useMemo(
    () =>
      insertAt === undefined
        ? parseEditorBlocks(value)
        : [
            ...parseEditorBlocks(value.slice(0, insertAt)),
            ...parseEditorBlocks(value.slice(insertAt), insertAt),
          ],
    [insertAt, value],
  );
  const definitions = blocks
    .filter(
      ({ node }) =>
        node.type === "definition" || node.type === "footnoteDefinition",
    )
    .map(({ source }) => source)
    .join("\n\n");
  const [menu, setMenu] = useState<number | null>(null);
  const [dragged, setDragged] = useState<number | null>(null);
  const [target, setTarget] = useState<Position | null>(null);
  const [message, setMessage] = useState("");
  const currentValue = useRef(liveValue);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    currentValue.current = liveValue;
  }, [liveValue]);
  const locked = Boolean(editor);
  const firstMovable = blocks[0]?.node.type === "yaml" ? 1 : 0;

  function apply(next: string) {
    if (maxLength !== undefined && next.length > maxLength) {
      setMessage(`Максимальная длина — ${maxLength} символов.`);
      return;
    }
    setMenu(null);
    setMessage("");
    currentValue.current = next;
    onChange(next);
  }

  function replace(index: number, text: string) {
    const content = currentValue.current;
    const start = getLiveStart(blocks[index].start);
    const block = parseEditorBlocks(content).find(
      (block) => block.start === start,
    );
    if (!block) return;
    apply(content.slice(0, block.start) + text + content.slice(block.end));
  }

  function move(
    fromIndex: number,
    targetIndex: number,
    after: boolean,
    focus = false,
  ) {
    const sourceBlock = blocks[fromIndex];
    const targetBlock = blocks[targetIndex];
    if (!sourceBlock || !targetBlock || sourceBlock === targetBlock) return;
    const content = currentValue.current;
    const currentBlocks = parseEditorBlocks(content);
    const from = currentBlocks.findIndex(
      ({ start }) => start === getLiveStart(sourceBlock.start),
    );
    const target = currentBlocks.findIndex(
      ({ start }) => start === getLiveStart(targetBlock.start),
    );
    if (from < firstMovable || target < firstMovable) return;

    const boundary = target + (after ? 1 : 0);
    const to = boundary > from ? boundary - 1 : boundary;
    if (from === to) return;
    const order = currentBlocks.map(({ source }) => source);
    const [source] = order.splice(from, 1);
    order.splice(to, 0, source);
    let next = content.slice(0, currentBlocks[0].start);
    currentBlocks.forEach(({ end }, index) => {
      const following = currentBlocks[index + 1];
      const gap = content.slice(end, following?.start);
      const separator = following && !gap.includes("\n\n") ? "\n\n" : gap;
      next += order[index] + separator;
    });
    apply(next);
    if (!focus) return;
    const start = parseEditorBlocks(next)[to]?.start;
    if (start === undefined) return;
    requestAnimationFrame(() => {
      list.current
        ?.querySelector<HTMLButtonElement>(
          `button[data-block-start="${start}"]`,
        )
        ?.focus({ preventScroll: true });
    });
  }

  function toggleMenu(start: number) {
    if (lockActions) return;
    if (editor) onFinish();
    const liveStart = getLiveStart(start);
    setMenu(menu === liveStart ? null : liveStart);
  }

  async function copy(index: number, cut: boolean) {
    setMessage("");
    const content = currentValue.current;
    const start = getLiveStart(blocks[index].start);
    const block = parseEditorBlocks(content).find(
      (block) => block.start === start,
    );
    if (!block) return;
    try {
      await navigator.clipboard.writeText(block.source);
      if (cut && currentValue.current === content) {
        apply(content.slice(0, block.start) + content.slice(block.end));
      } else {
        setMenu(null);
      }
    } catch {
      setMessage("Не удалось записать в буфер обмена.");
    }
  }

  function handleShortcut(
    event: KeyboardEvent<HTMLDivElement>,
    actions: BlockAction[],
  ) {
    const target = event.target;
    if (
      lockActions ||
      event.defaultPrevented ||
      !(target instanceof Element) ||
      target.closest('input, textarea, select, [role="menu"]')
    )
      return;

    const shortcut = pressedShortcut(event);
    if (!shortcut) return;
    const action = actions.find((item) => item.shortcut === shortcut);
    if (!action || action.disabled) return;

    if (shortcut === "Delete" && target.closest('[contenteditable="true"]'))
      return;
    if (shortcut === "Mod+C" || shortcut === "Mod+X") {
      const selection = window.getSelection();
      if (
        (selection && !selection.isCollapsed) ||
        event.currentTarget.querySelector(
          ".selectedCell, .cm-selectionBackground",
        )
      )
        return;
    }

    event.preventDefault();
    event.stopPropagation();
    action.select();
  }

  if (!blocks.length) return editor?.() ?? null;

  const insertionIndex =
    insertAt === undefined
      ? -1
      : blocks.findIndex(({ start }) => start >= insertAt);
  return (
    <div ref={list}>
      {blocks.map(({ node, start, end, source }, index) => {
        const active = editor !== undefined && start === activeStart;
        const open = menu === start && !locked;
        const canMove =
          !lockActions &&
          index >= firstMovable &&
          blocks.length > firstMovable + 1;
        const draggableImage =
          canMove &&
          node.type === "paragraph" &&
          node.children.length === 1 &&
          node.children[0].type === "image";
        const canConvert =
          ["paragraph", "heading", "blockquote", "list", "code"].includes(
            node.type,
          ) && !(node.type === "code" && node.lang === "h5p");
        const isTarget = target?.index === index && dragged !== index;
        const h5p =
          allowH5p && node.type === "code" && node.lang === "h5p"
            ? node.value
            : undefined;
        const editable = h5p !== undefined || canEditVisually(node);
        function editBlock(caret?: BlockCaret) {
          if (!editable) return;
          setMenu(null);
          edit({ start, suffixLength: value.length - end }, h5p, caret);
        }
        const actions: BlockAction[] = [
          ...(editable && h5p === undefined
            ? [{ label: "Редактировать текст", select: () => editBlock() }]
            : []),
          {
            label: "Вверх",
            shortcut: "Alt+ArrowUp",
            disabled: !canMove || index === firstMovable,
            select: () => move(index, index - 1, false, true),
          },
          {
            label: "Вниз",
            shortcut: "Alt+ArrowDown",
            disabled: !canMove || index === blocks.length - 1,
            select: () => move(index, index + 1, true, true),
          },
          {
            label: "Копировать",
            shortcut: "Mod+C",
            select: () => void copy(index, false),
          },
          {
            label: "Вырезать",
            shortcut: "Mod+X",
            select: () => void copy(index, true),
          },
          {
            label: "Дублировать",
            disabled: node.type === "yaml",
            select: () => replace(index, source + "\n\n" + source),
          },
          {
            label: "Удалить",
            shortcut: "Delete",
            destructive: true,
            select: () => replace(index, ""),
          },
        ];
        function startDrag(event: DragEvent<HTMLElement>) {
          event.dataTransfer.setData("text/plain", source);
          event.dataTransfer.effectAllowed = "move";
          setMenu(null);
          setDragged(index);
        }

        function endDrag() {
          setDragged(null);
          setTarget(null);
        }

        const handle = (
          <Button
            type="button"
            variant="ghost"
            size="small"
            aria-label={`Действия блока ${index + 1}`}
            data-block-start={start}
            title={
              canMove
                ? "Действия блока · перетащите для перемещения"
                : "Действия блока"
            }
            aria-haspopup="menu"
            aria-expanded={open}
            disabled={lockActions}
            draggable={canMove}
            className={cn(
              "editor-block-control size-6 any-pointer-coarse:size-11 shrink-0 rounded-md text-dark-gray transition-opacity",
              canMove && "cursor-grab active:cursor-grabbing",
            )}
            onClick={() => toggleMenu(start)}
            onDragStart={startDrag}
          >
            <Icon glyph="drag-handle" size="16" color="dark-gray" />
          </Button>
        );
        return (
          <Fragment key={start}>
            {index === insertionIndex && editor?.()}
            <div
              className="relative min-w-0"
              onKeyDownCapture={(event) => handleShortcut(event, actions)}
            >
              <div
                className={cn(
                  "editor-block-row flex min-w-0 items-start border-y border-transparent",
                  isTarget &&
                    (target.after ? "border-b-primary" : "border-t-primary"),
                )}
                onContextMenu={(event) => {
                  if (
                    lockActions ||
                    (event.target as HTMLElement).closest(".tiptap")
                  )
                    return;
                  event.preventDefault();
                  if (editor) onFinish();
                  setMenu(getLiveStart(start));
                }}
                data-draggable-image={draggableImage || undefined}
                onDragStartCapture={(event) => {
                  if (
                    !draggableImage ||
                    !(event.target instanceof HTMLImageElement)
                  )
                    return;
                  event.stopPropagation();
                  startDrag(event);
                }}
                onDragEndCapture={endDrag}
                onDragOverCapture={(event) => {
                  if (dragged === null || index < firstMovable) return;
                  event.preventDefault();
                  event.stopPropagation();
                  event.dataTransfer.dropEffect = "move";
                  const box = event.currentTarget.getBoundingClientRect();
                  const after = event.clientY > box.top + box.height / 2;
                  if (target?.index !== index || target.after !== after)
                    setTarget({ index, after });
                }}
                onDropCapture={(event) => {
                  if (dragged === null || index < firstMovable) return;
                  event.preventDefault();
                  event.stopPropagation();
                  const box = event.currentTarget.getBoundingClientRect();
                  move(
                    dragged,
                    index,
                    event.clientY > box.top + box.height / 2,
                  );
                  endDrag();
                }}
              >
                {active ? (
                  editor?.(handle)
                ) : (
                  <>
                    {handle}
                    <div
                      className={cn(
                        "min-w-0 flex-1 pr-2",
                        editable && "cursor-text",
                      )}
                      onKeyDown={(event) => {
                        if (
                          !(event.target instanceof HTMLImageElement) ||
                          (event.key !== "Enter" && event.key !== " ")
                        )
                          return;
                        event.preventDefault();
                        const rect = event.target.getBoundingClientRect();
                        editBlock({
                          left: rect.left + rect.width / 2,
                          top: rect.top + rect.height / 2,
                          image: true,
                        });
                      }}
                      onClick={(event) => {
                        const target = event.target as Element;
                        if (target.closest("button, input, iframe")) return;
                        const anchor = target.closest("a[href]");
                        const linkHref = anchor?.getAttribute("href");
                        if (
                          anchor &&
                          (!editable ||
                            !linkHref ||
                            event.altKey ||
                            event.metaKey ||
                            event.ctrlKey ||
                            event.shiftKey ||
                            !event.detail)
                        )
                          return;
                        const selection = window.getSelection();
                        if (
                          !selection?.isCollapsed &&
                          selection?.anchorNode &&
                          event.currentTarget.contains(selection.anchorNode)
                        )
                          return;
                        if (anchor) event.preventDefault();
                        if (!editable) {
                          event.currentTarget.parentElement
                            ?.querySelector<HTMLButtonElement>("[data-block-start]")
                            ?.focus({ preventScroll: true });
                          return;
                        }
                        editBlock({
                          left: event.clientX,
                          top: event.clientY,
                          linkHref: linkHref ?? undefined,
                          image: target instanceof HTMLImageElement,
                          mathLatex:
                            target.closest(".katex")
                              ?.querySelector('annotation[encoding="application/x-tex"]')
                              ?.textContent ?? undefined,
                        });
                      }}
                    >
                      {h5p !== undefined && !locked && (
                        <Button
                          type="button"
                          size="small"
                          variant="muted"
                          onClick={() => editBlock()}
                        >
                          Настроить H5P
                        </Button>
                      )}
                      {sourceOnly.has(node.type) ? (
                        <p className="text-sm text-dark-gray">
                          Служебные данные урока
                        </p>
                      ) : (
                        <MarkdownContent
                          content={source + "\n\n" + definitions}
                          allowH5p={allowH5p}
                          autoOpenH5p={false}
                          editorImages
                          draggableImages={draggableImage}
                        />
                      )}
                    </div>
                  </>
                )}
              </div>
              {open && (
                <BlockActions
                  actions={actions}
                  close={() => setMenu(null)}
                  formats={
                    canConvert
                      ? textFormats.map((format) => ({
                          label: format.label,
                          select: () => {
                            const body =
                              node.type === "code"
                                ? node.value
                                : node.type === "heading"
                                  ? source
                                      .replace(/^ {0,3}#{1,6}[ \t]+/, "")
                                      .replace(/\n {0,3}(?:=+|-+)\s*$/, "")
                                  : node.type === "blockquote"
                                    ? source.replace(/^ {0,3}> ?/gm, "")
                                    : node.type === "list"
                                      ? source.replace(
                                          /^ {0,3}(?:[-*+] |\d+[.)] )(?:\[[ xX]\] )?/gm,
                                          "",
                                        )
                                      : source;
                            const prefix = format.before;
                            const next =
                              prefix === "- " ||
                              prefix === "1. " ||
                              prefix === "- [ ] " ||
                              prefix === "> "
                                ? body
                                    .split("\n")
                                    .map((line) =>
                                      line ? prefix + line : line,
                                    )
                                    .join("\n")
                                : prefix + body;
                            replace(index, next);
                          },
                        }))
                      : undefined
                  }
                />
              )}
            </div>
          </Fragment>
        );
      })}
      {insertAt !== undefined && insertionIndex === -1 && editor?.()}
      {message && (
        <p role="status" className="text-sm text-red">
          {message}
        </p>
      )}
    </div>
  );
}

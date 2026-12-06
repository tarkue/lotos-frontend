import {
  Fragment,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { cn } from "@/src/shared/libs/utils";
import { Icon } from "../icon";
import { MarkdownContent } from "../markdown-content";
import { Button } from "../button";
import { BlockTypeSelect } from "./block-picker";
import { blocks as formats } from "./commands";

import { blockParser, canEditVisually } from "./block-parser";

export interface BlockRange {
  start: number;
  suffixLength: number;
}

const sourceOnly = new Set([
  "yaml",
  "definition",
  "footnoteDefinition",
  "html",
]);
const textFormats = [
  { label: "Обычный текст", before: "", sample: "" },
  ...formats.slice(0, 6),
];

type Position = { index: number; after: boolean };

export function BlockList({
  value,
  allowH5p,
  edit,
  activeStart,
  insertAt,
  editor,
  maxLength,
  onChange,
}: {
  value: string;
  allowH5p?: boolean;
  edit: (
    range: BlockRange,
    h5p?: string,
    caret?: { left: number; top: number },
  ) => void;
  activeStart?: number;
  insertAt?: number;
  editor?: ReactNode;
  maxLength?: number;
  onChange: (value: string) => void;
}) {
  const blocks = useMemo(
    () =>
      blockParser.parse(value).children.flatMap((node) => {
        const start = node.position?.start.offset;
        const end = node.position?.end.offset;
        return start === undefined || end === undefined
          ? []
          : [{ node, start, end, source: value.slice(start, end) }];
      }),
    [value],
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
  const currentValue = useRef(value);
  useEffect(() => {
    currentValue.current = value;
  }, [value]);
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
    const { start, end } = blocks[index];
    apply(value.slice(0, start) + text + value.slice(end));
  }

  function move(from: number, to: number) {
    if (
      from === to ||
      from < firstMovable ||
      to < firstMovable ||
      to >= blocks.length
    )
      return;
    const order = blocks.map(({ source }) => source);
    const [source] = order.splice(from, 1);
    order.splice(to, 0, source);
    let next = value.slice(0, blocks[0].start);
    blocks.forEach(({ end }, index) => {
      const following = blocks[index + 1];
      const gap = value.slice(end, following?.start);
      const separator = following && !gap.includes("\n\n") ? "\n\n" : gap;
      next += order[index] + separator;
    });
    apply(next);
  }

  async function copy(index: number, cut: boolean) {
    setMessage("");
    try {
      await navigator.clipboard.writeText(blocks[index].source);
      if (cut && currentValue.current === value) replace(index, "");
      else setMenu(null);
    } catch {
      setMessage("Не удалось записать в буфер обмена.");
    }
  }

  if (!blocks.length) return editor ?? null;

  const insertionIndex =
    insertAt === undefined
      ? -1
      : blocks.findIndex(({ start }) => start >= insertAt);
  return (
    <div className="space-y-0.5">
      {blocks.map(({ node, start, end, source }, index) => {
        if (start === activeStart) return <div key={start}>{editor}</div>;
        const open = menu === start && !locked;
        const canMove =
          !locked && index >= firstMovable && blocks.length > firstMovable + 1;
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
        function editBlock(caret?: { left: number; top: number }) {
          if (!editable) return;
          setMenu(null);
          edit({ start, suffixLength: value.length - end }, h5p, caret);
        }
        const actions = [
          {
            id: "edit",
            label: h5p === undefined ? "Редактировать" : "Настроить H5P",
            disabled: !editable,
          },
          {
            id: "up",
            label: "Вверх",
            disabled: !canMove || index === firstMovable,
          },
          {
            id: "down",
            label: "Вниз",
            disabled: !canMove || index === blocks.length - 1,
          },
          { id: "copy", label: "Копировать" },
          { id: "cut", label: "Вырезать" },
          {
            id: "duplicate",
            label: "Дублировать",
            disabled: node.type === "yaml",
          },
          { id: "delete", label: "Удалить" },
        ] as const;
        return (
          <Fragment key={start}>
            {index === insertionIndex && editor}
            <div className="relative min-w-0">
              <div
                className={cn(
                  "group flex min-w-0 items-start gap-1 rounded-lg border-y border-transparent hover:bg-base-raised/60 focus-within:bg-base-raised/60",
                  isTarget &&
                    (target.after ? "border-b-primary" : "border-t-primary"),
                )}
                onContextMenu={(event) => {
                  if (locked) return;
                  event.preventDefault();
                  setMenu(start);
                }}
                onDragOver={(event) => {
                  if (dragged === null || index < firstMovable) return;
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "move";
                  const box = event.currentTarget.getBoundingClientRect();
                  const after = event.clientY > box.top + box.height / 2;
                  if (target?.index !== index || target.after !== after)
                    setTarget({ index, after });
                }}
                onDrop={(event) => {
                  if (dragged === null || index < firstMovable) return;
                  event.preventDefault();
                  const boundary =
                    index + (target?.index === index && target.after ? 1 : 0);
                  move(dragged, boundary > dragged ? boundary - 1 : boundary);
                  setDragged(null);
                  setTarget(null);
                }}
              >
                <Button
                  type="button"
                  variant="ghost"
                  size="small"
                  aria-label={`Действия блока ${index + 1}`}
                  title={
                    canMove
                      ? "Действия блока · перетащите для перемещения"
                      : "Действия блока"
                  }
                  aria-expanded={open}
                  disabled={locked}
                  draggable={canMove}
                  className={cn(
                    "size-7 shrink-0 rounded-md text-dark-gray transition-opacity hover:bg-base-raised sm:opacity-45 sm:group-hover:opacity-100 sm:focus-visible:opacity-100",
                    canMove && "cursor-grab active:cursor-grabbing",
                  )}
                  onClick={() => setMenu(open ? null : start)}
                  onDragStart={(event) => {
                    event.dataTransfer.setData("text/plain", source);
                    event.dataTransfer.effectAllowed = "move";
                    setMenu(null);
                    setDragged(index);
                  }}
                  onDragEnd={() => {
                    setDragged(null);
                    setTarget(null);
                  }}
                >
                  <Icon glyph="drag-handle" size="16" color="dark-gray" />
                </Button>
                <div
                  className={cn(
                    "min-w-0 flex-1 px-2 py-0.5",
                    editable && "cursor-text",
                  )}
                  onClick={(event) => {
                    if (
                      (event.target as HTMLElement).closest(
                        "button, a, input, iframe",
                      )
                    )
                      return;
                    const selection = window.getSelection();
                    if (
                      !selection?.isCollapsed &&
                      selection?.anchorNode &&
                      event.currentTarget.contains(selection.anchorNode)
                    )
                      return;
                    editBlock({ left: event.clientX, top: event.clientY });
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
                    />
                  )}
                </div>
              </div>
              {open && (
                <div
                  className="absolute top-full left-0 z-20 w-64 max-w-full space-y-2 rounded-xl border border-base-border bg-base p-2 shadow-md"
                  onKeyDown={(event) => {
                    if (event.key === "Escape") {
                      event.stopPropagation();
                      setMenu(null);
                    }
                  }}
                >
                  {canConvert && (
                    <BlockTypeSelect
                      label="Изменить тип блока"
                      commands={textFormats.map((format) => ({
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
                                  .map((line) => (line ? prefix + line : line))
                                  .join("\n")
                              : prefix + body;
                          replace(index, next);
                        },
                      }))}
                    />
                  )}
                  <div className="grid grid-cols-2 gap-1">
                    {actions.map((action) => (
                      <Button
                        key={action.id}
                        type="button"
                        variant={action.id === "delete" ? "danger" : "ghost"}
                        size="small"
                        className="justify-start rounded-md px-2 hover:bg-base-raised"
                        disabled={"disabled" in action && action.disabled}
                        onClick={() => {
                          switch (action.id) {
                            case "edit":
                              return editBlock();
                            case "up":
                              return move(index, index - 1);
                            case "down":
                              return move(index, index + 1);
                            case "copy":
                              return void copy(index, false);
                            case "cut":
                              return void copy(index, true);
                            case "duplicate":
                              return replace(index, source + "\n\n" + source);
                            case "delete":
                              return replace(index, "");
                          }
                        }}
                      >
                        {action.label}
                      </Button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </Fragment>
        );
      })}
      {insertAt !== undefined && insertionIndex === -1 && editor}
      {message && (
        <p role="status" className="text-sm text-red">
          {message}
        </p>
      )}
    </div>
  );
}

"use client";

import { Table } from "@tiptap/extension-table";
import {
  NodeViewContent,
  NodeViewWrapper,
  ReactNodeViewRenderer,
  type NodeViewProps,
} from "@tiptap/react";
import { MoreHorizontal, Plus } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "../button";
import { useEditorPopupPosition } from "./popup-position";

function cellPosition(
  { node, getPos }: NodeViewProps,
  row: number,
  column: number,
) {
  const tableStart = getPos();
  if (typeof tableStart !== "number") return;
  let position: number | undefined;
  node.forEach((rowNode, rowOffset, rowIndex) => {
    if (rowIndex !== row) return;
    rowNode.forEach((_, cellOffset, cellIndex) => {
      if (cellIndex === column)
        position = tableStart + rowOffset + cellOffset + 4;
    });
  });
  return position;
}

function EditorTableView(props: NodeViewProps) {
  const { node, editor, getPos } = props;
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState({ row: 0, column: 0 });
  const menu = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const rows = node.childCount;
  const columns = node.firstChild?.childCount ?? 0;

  useEffect(() => {
    if (!open) return;
    function dismiss(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !menu.current?.contains(event.target) &&
        !trigger.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("pointerdown", dismiss, true);
    return () => document.removeEventListener("pointerdown", dismiss, true);
  }, [open]);

  function chainAt(row: number, column: number) {
    const position = cellPosition(props, row, column);
    return position === undefined
      ? null
      : editor.chain().setTextSelection(position);
  }

  function append(axis: "row" | "column") {
    const chain =
      axis === "row" ? chainAt(rows - 1, 0) : chainAt(0, columns - 1);
    const applied =
      axis === "row"
        ? chain?.addRowAfter().run()
        : chain?.addColumnAfter().run();
    const start = getPos();
    if (!applied || typeof start !== "number") return;
    const updated = editor.state.doc.nodeAt(start);
    if (!updated) return;
    const position = cellPosition(
      { ...props, node: updated },
      axis === "row" ? rows : 0,
      axis === "column" ? columns : 0,
    );
    if (position !== undefined) editor.commands.focus(position);
  }

  function openMenu() {
    if (open) return setOpen(false);
    const { $from } = editor.state.selection;
    const start = getPos();
    for (let depth = $from.depth; depth > 0; depth--) {
      if (
        $from.node(depth).type.name !== "table" ||
        $from.before(depth) !== start
      )
        continue;
      setTarget({ row: $from.index(depth), column: $from.index(depth + 1) });
      setOpen(true);
      return;
    }
    setTarget({ row: 0, column: 0 });
    setOpen(true);
  }

  const controls = [
    {
      label: "Вставить строку выше",
      disabled: target.row === 0,
      command: () =>
        chainAt(target.row, target.column)?.addRowBefore().focus().run(),
    },
    {
      label: "Вставить строку ниже",
      command: () =>
        chainAt(target.row, target.column)?.addRowAfter().focus().run(),
    },
    {
      label: "Вставить столбец слева",
      command: () =>
        chainAt(target.row, target.column)?.addColumnBefore().focus().run(),
    },
    {
      label: "Вставить столбец справа",
      command: () =>
        chainAt(target.row, target.column)?.addColumnAfter().focus().run(),
    },
    {
      label: "Удалить строку",
      disabled: rows <= 1,
      command: () => {
        const chain = chainAt(target.row, target.column)?.deleteRow();
        if (target.row === 0) chain?.toggleHeaderRow();
        chain?.focus().run();
      },
    },
    {
      label: "Удалить столбец",
      disabled: columns <= 1,
      command: () =>
        chainAt(target.row, target.column)?.deleteColumn().focus().run(),
    },
  ];

  useEditorPopupPosition(menu, {
    open,
    itemCount: controls.length,
    getAnchorRect: () => trigger.current?.getBoundingClientRect(),
    align: "end",
    preferredWidth: 208,
  });

  const edgeStyle =
    "rounded-md bg-base-sunken/60 text-dark-gray hover:bg-base-border hover:text-primary focus-visible:outline-2 focus-visible:outline-primary";

  return (
    <NodeViewWrapper className="relative max-w-full">
      <div className="max-w-full p-0.5">
        <div className="grid w-full max-w-xl grid-cols-[minmax(0,1fr)_1.75rem] grid-rows-[auto_1.75rem] gap-1">
          <div className="min-w-0 overflow-x-auto">
            <NodeViewContent<"table">
              as="table"
              className="w-full border-collapse bg-base [&_td]:min-w-14 [&_th]:min-w-14"
            />
          </div>
          <Button
            type="button"
            contentEditable={false}
            variant="ghost"
            size="none"
            aria-label="Добавить столбец"
            title="Добавить столбец справа"
            className={edgeStyle}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => append("column")}
          >
            <Plus size={15} />
          </Button>
          <Button
            type="button"
            contentEditable={false}
            variant="ghost"
            size="none"
            aria-label="Добавить строку"
            title="Добавить строку снизу"
            className={edgeStyle}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => append("row")}
          >
            <Plus size={15} />
          </Button>
          <Button
            ref={trigger}
            type="button"
            contentEditable={false}
            variant="ghost"
            size="none"
            aria-label="Действия со строкой и столбцом"
            aria-expanded={open}
            title="Действия со строкой и столбцом"
            className={edgeStyle}
            onMouseDown={(event) => event.preventDefault()}
            onClick={openMenu}
          >
            <MoreHorizontal size={16} />
          </Button>
        </div>
      </div>
      {open && (
        <div
          ref={menu}
          contentEditable={false}
          role="group"
          aria-label="Действия таблицы"
          className="absolute z-20 grid gap-0.5 overflow-y-auto overscroll-contain rounded-lg border border-base-border bg-base p-1 shadow-md"
          onKeyDown={(event) => {
            if (event.key !== "Escape") return;
            event.stopPropagation();
            setOpen(false);
            trigger.current?.focus({ preventScroll: true });
          }}
        >
          {controls.map(({ label, disabled, command }) => (
            <Button
              key={label}
              type="button"
              size="none"
              variant="ghost"
              disabled={disabled}
              className="justify-start rounded-md px-2 py-1 text-sm hover:bg-base-raised disabled:opacity-40"
              onClick={() => {
                setOpen(false);
                command();
              }}
            >
              {label}
            </Button>
          ))}
        </div>
      )}
    </NodeViewWrapper>
  );
}

export const EditorTable = Table.extend({
  addNodeView() {
    return ReactNodeViewRenderer(EditorTableView, {
      contentDOMElementTag: "tbody",
    });
  },
});

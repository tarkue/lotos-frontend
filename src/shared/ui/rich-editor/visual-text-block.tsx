"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  EditorContent,
  useEditor,
  useEditorState,
  type Editor,
} from "@tiptap/react";
import {
  Bold,
  Code2,
  Italic,
  Link2,
  Sigma,
  Strikethrough,
  Type,
} from "lucide-react";
import { TaskList } from "@tiptap/extension-list";
import { TableKit } from "@tiptap/extension-table";
import { InlineMath, BlockMath } from "@tiptap/extension-mathematics";
import Image from "@tiptap/extension-image";
import { Toggle } from "../toggle";
import { Input } from "../input";
import StarterKit from "@tiptap/starter-kit";
import { Markdown } from "@tiptap/markdown";
import HardBreak from "@tiptap/extension-hard-break";
import { Button } from "../button";
import { Icon } from "../icon";
import { visualLineBreak } from "../markdown-content/line-breaks";
import { BlockSuggestions } from "./block-picker";
import { blocks, type Format } from "./commands";
import { EditorTaskItem } from "./task-item";
import { EditorTable } from "./editor-table";
import { EditorCodeBlock } from "./editor-code-block";

type Insertion = Format | "image" | "h5p";
type Slash = { from: number; to: number; query: string };

const extensions = [
  StarterKit.configure({
    hardBreak: false,
    codeBlock: false,
    trailingNode: false,
    underline: false,
    link: { openOnClick: false },
  }),
  TaskList,
  EditorTaskItem,
  TableKit.configure({ table: false }),
  EditorTable,
  EditorCodeBlock,
  Image.configure({ inline: true }),
  InlineMath,
  BlockMath,
  HardBreak.extend({ renderMarkdown: () => visualLineBreak }),
  Markdown.configure({ markedOptions: { gfm: true, breaks: true } }),
];

const marks = [
  { name: "bold", label: "Полужирный", Icon: Bold },
  { name: "italic", label: "Курсив", Icon: Italic },
  { name: "strike", label: "Зачёркнутый", Icon: Strikethrough },
  { name: "code", label: "Код в строке", Icon: Code2 },
] as const;

function commandAtCursor(editor: Editor): Slash | null {
  const { selection } = editor.state;
  if (!selection.empty) return null;
  const { $from, from } = selection;
  if (
    !$from.depth ||
    !["paragraph", "heading", "blockquote"].includes($from.node(1).type.name)
  )
    return null;
  const before = $from.parent.textBetween(0, $from.parentOffset, "\n", "\n");
  const match = before.match(/(?:^|\n)\/([^\n/]{0,48})$/);
  return match
    ? { from: from - match[1].length - 1, to: from, query: match[1] }
    : null;
}

function emptyListItem(selection: Editor["state"]["selection"]) {
  const { $from, empty } = selection;
  if (
    !empty ||
    $from.parent.type.name !== "paragraph" ||
    $from.parent.content.size
  )
    return null;

  const depth = $from.depth - 1;
  if (depth < 2) return null;
  const item = $from.node(depth);
  if (
    !["listItem", "taskItem"].includes(item.type.name) ||
    item.childCount !== 1
  )
    return null;

  return {
    from: $from.before(depth),
    to: $from.after(depth),
    previous: $from.index(depth - 1) > 0,
    onlyItem: depth === 2 && $from.node(1).childCount === 1,
  };
}

function markdownWithoutItem(
  editor: Editor,
  item: { from: number; to: number },
) {
  const { doc } = editor.state;
  const serialize = (part: typeof doc) =>
    part.content.size
      ? (editor.markdown?.serialize(part.toJSON()).trimEnd() ?? "")
      : "";

  return {
    before: serialize(doc.cut(0, item.from)),
    after: serialize(doc.cut(item.to)),
  };
}

function atVerticalBoundary(view: Editor["view"], direction: "up" | "down") {
  const { doc, selection } = view.state;
  const { $head } = selection;
  if (
    !selection.empty ||
    !$head.parent.isTextblock ||
    !view.endOfTextblock(direction)
  )
    return false;

  const from = direction === "up" ? 0 : $head.after();
  const to = direction === "up" ? $head.before() : doc.content.size;
  let hasTextBlock = false;
  doc.nodesBetween(from, to, (node) => {
    if (node.isTextblock) hasTextBlock = true;
    return !hasTextBlock;
  });
  return !hasTextBlock;
}

function splitMarkdown(editor: Editor) {
  const { selection, doc } = editor.state;
  const block = selection.$from.depth ? selection.$from.node(1) : null;
  if (!editor.markdown) return;
  if (
    !block ||
    !["paragraph", "heading", "blockquote"].includes(block.type.name) ||
    (block.type.name === "blockquote" &&
      (block.childCount !== 1 || !block.firstChild?.isTextblock))
  ) {
    return { left: editor.getMarkdown(), right: "" };
  }
  const left = doc.cut(0, selection.from);
  const right = doc.cut(selection.to);
  const rootText = right.firstChild;
  const rightText =
    block.type.name === "blockquote" ? rootText?.firstChild : rootText;
  const rightBlocks = right.toJSON().content ?? [];
  if (rootText?.type.name === block.type.name && rightText?.isTextblock) {
    rightBlocks.splice(
      0,
      1,
      ...(rightText.content.size
        ? [{ type: "paragraph", content: rightText.content.toJSON() }]
        : []),
    );
  }
  return {
    left: left.content.size ? editor.markdown.serialize(left.toJSON()) : "",
    right: rightBlocks.length
      ? editor.markdown.serialize({ type: "doc", content: rightBlocks })
      : "",
  };
}

export function VisualTextBlock({
  value,
  label,
  focusOnMount,
  allowH5p,
  maxLength,
  caret,
  verticalCaret,
  onChange,
  onFinish,
  onBackspace,
  onMoveVertically,
  onSplit,
  onAdvanced,
}: {
  value: string;
  label: string;
  focusOnMount?: boolean;
  allowH5p?: boolean;
  maxLength?: number;
  caret?: { left: number; top: number };
  verticalCaret?: { left: number; edge: "start" | "end" };
  onChange: (text: string) => void;
  onFinish: () => void;
  onBackspace: () => void;
  onMoveVertically: (direction: "up" | "down", left: number) => void;
  onSplit: (left: string, right: string, following?: string) => boolean;
  onAdvanced: (insertion: Insertion, left: string, right: string) => void;
}) {
  const id = useId();
  const editorRef = useRef<Editor | null>(null);
  const pickerRef = useRef<HTMLDivElement>(null);
  const [toolbarOpen, setToolbarOpen] = useState(false);
  const [detail, setDetail] = useState<{
    kind: "link" | "formula";
    text: string;
  } | null>(null);
  const [tools, setTools] = useState(false);
  const [selectionVisible, setSelectionVisible] = useState(false);
  const [slash, setSlash] = useState<Slash | null>(null);
  const [activeOption, setActiveOption] = useState(0);
  const [limitReached, setLimitReached] = useState(false);

  useEffect(() => {
    if (!tools) return;
    function dismissOutside(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !pickerRef.current?.contains(event.target)
      )
        setTools(false);
    }
    document.addEventListener("pointerdown", dismissOutside, true);
    return () =>
      document.removeEventListener("pointerdown", dismissOutside, true);
  }, [tools]);

  const entries: { label: string; action: Insertion }[] = [
    ...blocks.map((format) => ({ label: format.label, action: format })),
    { label: "Изображение", action: "image" },
    ...(allowH5p ? [{ label: "Упражнение H5P", action: "h5p" as const }] : []),
  ];
  const filtered = slash
    ? entries.filter(({ label, action }) => {
        const query = slash.query.trim().toLowerCase();
        return (
          label.toLowerCase().includes(query) ||
          (typeof action !== "string" &&
            action.headingLevel !== undefined &&
            query === `h${action.headingLevel}`)
        );
      })
    : [];

  function choose(insertion: Insertion, command?: Slash | null) {
    const editor = editorRef.current;
    if (!editor) return;
    setTools(false);
    setSlash(null);
    if (command) editor.commands.deleteRange(command);
    if (
      typeof insertion !== "string" &&
      insertion.headingLevel !== undefined &&
      editor.state.selection.$from.depth === 1
    ) {
      editor
        .chain()
        .focus()
        .setHeading({ level: insertion.headingLevel })
        .run();
      return;
    }
    const split = splitMarkdown(editor);
    if (split) onAdvanced(insertion, split.left, split.right);
  }

  const editor = useEditor({
    extensions,
    content: value,
    contentType: "markdown",
    immediatelyRender: false,
    autofocus: focusOnMount ? (verticalCaret?.edge ?? "end") : false,
    editorProps: {
      handleKeyDown(view, event) {
        if (event.isComposing || event.defaultPrevented) return false;
        const current = editorRef.current;
        if (!current) return false;
        const { selection, doc } = view.state;
        const unmodified =
          !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey;
        if (unmodified && event.key === "Backspace") {
          const item = emptyListItem(selection);
          if (item?.previous) {
            const previous = doc.resolve(item.from).nodeBefore;
            if (!previous) return true;
            let cursor = item.from - previous.nodeSize;
            doc.nodesBetween(cursor, item.from, (node, pos) => {
              if (node.isTextblock) cursor = pos + node.nodeSize - 1;
            });
            current.chain().deleteRange(item).setTextSelection(cursor).run();
            return true;
          }
          if (
            selection.empty &&
            doc.childCount === 1 &&
            (current.isEmpty || item?.onlyItem)
          ) {
            onBackspace();
            return true;
          }
        }
        if (event.key === "Enter" && event.shiftKey && !event.altKey) {
          setSlash(null);
          if (view.state.selection.$from.parent.type.name === "codeBlock") {
            view.dispatch(view.state.tr.insertText("\n"));
          } else {
            editorRef.current?.commands.setHardBreak();
          }
          return true;
        }
        if (slash) {
          if (event.key === "Escape") {
            event.stopPropagation();
            setSlash(null);
            return true;
          }
          if (
            (event.key === "ArrowUp" || event.key === "ArrowDown") &&
            filtered.length
          ) {
            const step = event.key === "ArrowDown" ? 1 : -1;
            setActiveOption(
              (index) => (index + step + filtered.length) % filtered.length,
            );
            return true;
          }
          if (event.key === "Enter" && filtered[activeOption]) {
            choose(filtered[activeOption].action, slash);
            return true;
          }
        }
        if (
          unmodified &&
          (event.key === "ArrowUp" || event.key === "ArrowDown")
        ) {
          const direction = event.key === "ArrowUp" ? "up" : "down";
          if (atVerticalBoundary(view, direction)) {
            onMoveVertically(direction, view.coordsAtPos(selection.head).left);
            return true;
          }
        }
        if (event.key === "Enter" && unmodified) {
          const item = emptyListItem(selection);
          if (item) {
            const parts = markdownWithoutItem(current, item);
            onSplit(parts.before, "", parts.after);
            return true;
          }
          const top =
            view.state.selection.$from.depth > 0
              ? view.state.selection.$from.node(1).type.name
              : "";
          if (
            [
              "bulletList",
              "orderedList",
              "taskList",
              "codeBlock",
              "table",
            ].includes(top)
          )
            return false;
          const split = splitMarkdown(current);
          if (split) onSplit(split.left, split.right);
          return true;
        }
        return false;
      },
      attributes: {
        role: "textbox",
        "aria-label": label,
        "aria-multiline": "true",
        autocapitalize: "sentences",
        class: "min-h-6 pr-2 outline-none",
      },
    },
    onCreate({ editor }) {
      editorRef.current = editor;
      if (caret || verticalCaret) {
        requestAnimationFrame(() => {
          if (editor.isDestroyed) return;
          const { view } = editor;
          const current = view.coordsAtPos(editor.state.selection.head);
          const bounds = view.dom.getBoundingClientRect();
          const point = caret ?? {
            left: Math.min(
              bounds.right - 1,
              Math.max(bounds.left, verticalCaret?.left ?? current.left),
            ),
            top: (current.top + current.bottom) / 2,
          };
          const hit = view.posAtCoords(point);
          if (hit && editor.state.doc.resolve(hit.pos).parent.isTextblock) {
            editor.commands.setTextSelection(hit.pos);
          }
        });
      }
    },
    onUpdate({ editor }) {
      const markdown = editor.getMarkdown();
      if (maxLength !== undefined && markdown.length > maxLength) {
        editor.commands.setContent(value, {
          contentType: "markdown",
          emitUpdate: false,
        });
        editor.commands.focus("end");
        setLimitReached(true);
      } else {
        onChange(markdown);
        setLimitReached(false);
      }
      setSlash(commandAtCursor(editor));
      setActiveOption(0);
    },
    onSelectionUpdate({ editor }) {
      setSelectionVisible(!editor.state.selection.empty);
      const currentCommand = commandAtCursor(editor);
      setSlash((previous) =>
        previous?.from === currentCommand?.from ? currentCommand : null,
      );
    },
    onBlur() {
      setSlash(null);
      setSelectionVisible(false);
    },
  });

  const active = useEditorState({
    editor,
    selector: ({ editor }) => ({
      marks: marks.map(({ name }) => Boolean(editor?.isActive(name))),
      formula: editor?.isActive("blockMath") ?? false,
      inlineFormula: editor?.isActive("inlineMath") ?? false,
      image: editor?.isActive("image") ?? false,
      link: editor?.isActive("link") ?? false,
      latex: String(editor?.getAttributes("blockMath").latex ?? ""),
      inlineLatex: String(editor?.getAttributes("inlineMath").latex ?? ""),
      alt: String(editor?.getAttributes("image").alt ?? ""),
    }),
  });

  function applyDetail() {
    if (!detail || !editor) return;
    const value = detail.text.trim();
    const chain = editor.chain().focus();
    if (detail.kind === "link") {
      if (!value) chain.extendMarkRange("link").unsetLink().run();
      else if (/^(?:https?:\/\/|mailto:|\/(?!\/))/i.test(value)) {
        if (editor.state.selection.empty && !active?.link) {
          chain
            .insertContent({
              type: "text",
              text: value,
              marks: [{ type: "link", attrs: { href: value } }],
            })
            .run();
        } else {
          chain.extendMarkRange("link").setLink({ href: value }).run();
        }
      } else return;
    } else if (value && !value.includes("$")) {
      if (active?.inlineFormula) chain.updateInlineMath({ latex: value }).run();
      else chain.insertInlineMath({ latex: value }).run();
    } else return;
    setDetail(null);
  }

  return (
    <section
      aria-label={label}
      className="min-w-0"
      onKeyDown={(event) => {
        if (event.key !== "Escape" || event.defaultPrevented) return;
        event.preventDefault();
        event.stopPropagation();
        if (detail) setDetail(null);
        else if (tools) setTools(false);
        else if (toolbarOpen) setToolbarOpen(false);
        else return onFinish();
        editor?.commands.focus();
      }}
    >
      <div className="editor-block-row flex min-w-0 items-start">
        <div ref={pickerRef} className="relative shrink-0">
          <Button
            type="button"
            variant="ghost"
            size="small"
            aria-label="Добавить элемент"
            aria-expanded={tools}
            aria-controls={tools ? `${id}-picker` : undefined}
            className="editor-block-control size-6 rounded-md text-dark-gray transition-opacity"
            onClick={() => {
              setSlash(null);
              setActiveOption(0);
              setTools(!tools);
            }}
            onKeyDown={(event) => {
              if (!tools) return;
              if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                event.preventDefault();
                const step = event.key === "ArrowDown" ? 1 : -1;
                setActiveOption(
                  (index) => (index + step + entries.length) % entries.length,
                );
              }
              if (event.key === "Enter" && entries[activeOption]) {
                event.preventDefault();
                choose(entries[activeOption].action);
              }
            }}
          >
            <Icon glyph="add" size="16" color="dark-gray" />
          </Button>
          {tools && (
            <BlockSuggestions
              id={`${id}-picker`}
              active={activeOption}
              commands={entries.map(({ label, action }) => ({
                label,
                select: () => choose(action),
              }))}
              onHighlight={setActiveOption}
            />
          )}
        </div>
        <div className="relative min-w-0 flex-1">
          {!value && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-0 text-light-gray"
            >
              Напишите текст или нажмите /
            </span>
          )}
          <EditorContent
            editor={editor}
            className="markdown-content cursor-text [&_.tableWrapper]:overflow-x-auto [&_.tiptap-mathematics-render]:max-w-full [&_.tiptap-mathematics-render]:overflow-auto"
          />
          {slash && (
            <BlockSuggestions
              id={id}
              active={activeOption}
              getAnchorRect={
                editor ? () => editor.view.coordsAtPos(slash.to) : undefined
              }
              commands={filtered.map(({ label, action }) => ({
                label,
                select: () => choose(action, slash),
              }))}
              onHighlight={setActiveOption}
            />
          )}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="none"
          aria-label="Форматирование"
          title="Форматирование"
          aria-expanded={toolbarOpen}
          className="size-6 shrink-0 rounded-md text-dark-gray hover:bg-base-sunken"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => setToolbarOpen(!toolbarOpen)}
        >
          <Type size={16} />
        </Button>
      </div>
      {(toolbarOpen || selectionVisible) && !slash && !tools && (
        <div
          role="group"
          aria-label="Форматирование текста"
          className="mx-1 mt-1 flex w-fit max-w-full flex-wrap items-center gap-0.5 rounded-md border border-base-border bg-base p-0.5"
        >
          {marks.map(({ name, label, Icon }, index) => (
            <Toggle
              key={name}
              type="button"
              aria-label={label}
              title={label}
              pressed={active?.marks[index] ?? false}
              onMouseDown={(event) => event.preventDefault()}
              onPressedChange={() =>
                editor?.chain().focus().toggleMark(name).run()
              }
            >
              <Icon size={16} />
            </Toggle>
          ))}
          <Toggle
            type="button"
            aria-label="Ссылка"
            title="Ссылка"
            pressed={active?.link ?? false}
            onMouseDown={(event) => event.preventDefault()}
            onPressedChange={() =>
              setDetail({
                kind: "link",
                text: editor?.getAttributes("link").href ?? "",
              })
            }
          >
            <Link2 size={16} />
          </Toggle>
          <Toggle
            type="button"
            aria-label="Формула в строке"
            title="Формула в строке"
            pressed={active?.inlineFormula ?? false}
            onMouseDown={(event) => event.preventDefault()}
            onPressedChange={() =>
              setDetail({ kind: "formula", text: active?.inlineLatex ?? "" })
            }
          >
            <Sigma size={16} />
          </Toggle>
        </div>
      )}
      {detail && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Input
            autoFocus
            aria-label={
              detail.kind === "link" ? "Адрес ссылки" : "Формула LaTeX"
            }
            placeholder={detail.kind === "link" ? "https://" : "a^2 + b^2"}
            className="min-w-0 flex-1 bg-base"
            value={detail.text}
            onChange={(event) =>
              setDetail({ ...detail, text: event.target.value })
            }
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                applyDetail();
              }
            }}
          />
          <Button type="button" size="small" onClick={applyDetail}>
            Применить
          </Button>
          <Button
            type="button"
            size="small"
            variant="muted"
            onClick={() => setDetail(null)}
          >
            Отмена
          </Button>
        </div>
      )}
      {active?.formula && (
        <Input
          aria-label="Формула LaTeX"
          value={active.latex}
          className="mt-2 bg-base"
          onChange={(event) => {
            if (!event.target.value.includes("$"))
              editor?.commands.updateBlockMath({ latex: event.target.value });
          }}
        />
      )}
      {active?.image && (
        <Input
          aria-label="Описание изображения"
          value={active.alt}
          className="mt-2 bg-base"
          onChange={(event) =>
            editor?.commands.updateAttributes("image", {
              alt: event.target.value.replace(/[\[\]\r\n]/g, " "),
            })
          }
        />
      )}
      {limitReached && (
        <p role="alert" className="text-sm text-red">
          Достигнута максимальная длина блока.
        </p>
      )}
    </section>
  );
}

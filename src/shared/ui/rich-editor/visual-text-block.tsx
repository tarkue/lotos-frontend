"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Markdown } from "@tiptap/markdown";
import HardBreak from "@tiptap/extension-hard-break";
import { Button } from "../button";
import { Icon } from "../icon";
import { visualLineBreak } from "../markdown-content/line-breaks";
import { BlockSuggestions, BlockTypeSelect } from "./block-picker";
import { blocks, type Format } from "./commands";

type Insertion = Format | "image" | "h5p";
type Slash = { from: number; to: number; query: string };

const extensions = [
  StarterKit.configure({ hardBreak: false, link: { openOnClick: false } }),
  HardBreak.extend({ renderMarkdown: () => visualLineBreak }),
  Markdown.configure({ markedOptions: { gfm: true, breaks: true } }),
];

function commandAtCursor(editor: Editor): Slash | null {
  const { selection } = editor.state;
  if (!selection.empty) return null;
  const { $from, from } = selection;
  const before = $from.parent.textBetween(0, $from.parentOffset, "\n", "\n");
  const match = before.match(/(?:^|\n)\/([^\n/]{0,48})$/);
  return match
    ? { from: from - match[1].length - 1, to: from, query: match[1] }
    : null;
}

function splitMarkdown(editor: Editor) {
  const { selection, doc } = editor.state;
  const block = doc.firstChild;
  if (!block || !editor.markdown) return;
  const serialize = (content: ReturnType<typeof block.toJSON>) =>
    editor.markdown!.serialize({ type: "doc", content: [content] });
  const left = block.cut(0, Math.max(0, selection.from - 1));
  const right = block.cut(Math.max(0, selection.to - 1));
  return {
    left: left.content.size ? serialize(left.toJSON()) : "",
    right: right.content.size
      ? serialize({ type: "paragraph", content: right.toJSON().content })
      : "",
  };
}

export function VisualTextBlock({
  value,
  label,
  focusOnMount,
  allowH5p,
  maxLength,
  navigation,
  onChange,
  onSplit,
  onAdvanced,
}: {
  value: string;
  label: string;
  focusOnMount?: boolean;
  allowH5p?: boolean;
  maxLength?: number;
  navigation: ReactNode;
  onChange: (text: string) => void;
  onSplit: (left: string, right: string) => boolean;
  onAdvanced: (insertion: Insertion, left: string, right: string) => void;
}) {
  const id = useId();
  const editorRef = useRef<Editor | null>(null);
  const [tools, setTools] = useState(false);
  const [selectionVisible, setSelectionVisible] = useState(false);
  const [slash, setSlash] = useState<Slash | null>(null);
  const [activeOption, setActiveOption] = useState(0);
  const [limitReached, setLimitReached] = useState(false);

  const entries: { label: string; action: Insertion }[] = [
    ...blocks.map((format) => ({ label: format.label, action: format })),
    { label: "Изображение", action: "image" },
    ...(allowH5p ? [{ label: "Упражнение H5P", action: "h5p" as const }] : []),
  ];
  const filtered = slash
    ? entries.filter(({ label }) =>
        label.toLowerCase().includes(slash.query.trim().toLowerCase()),
      )
    : [];

  function choose(insertion: Insertion, command?: Slash | null) {
    const editor = editorRef.current;
    if (!editor) return;
    setTools(false);
    setSlash(null);
    if (command) editor.commands.deleteRange(command);
    if (typeof insertion !== "string" && /^#{2,3} $/.test(insertion.before)) {
      editor
        .chain()
        .focus()
        .setHeading({ level: insertion.before.length === 3 ? 2 : 3 })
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
    autofocus: focusOnMount ? "end" : false,
    editorProps: {
      handleKeyDown(_view, event) {
        if (event.isComposing || event.defaultPrevented) return false;
        if (event.key === "Enter" && event.shiftKey && !event.altKey) {
          setSlash(null);
          editorRef.current?.commands.setHardBreak();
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
          event.key === "Enter" &&
          !event.ctrlKey &&
          !event.metaKey &&
          !event.altKey
        ) {
          const current = editorRef.current;
          const split = current && splitMarkdown(current);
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
        class:
          "min-h-9 px-2 py-1 outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-primary rounded-md",
      },
    },
    onCreate({ editor }) {
      editorRef.current = editor;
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

  return (
    <section aria-label={label} className="min-w-0">
      <div className="flex min-w-0 items-start gap-1">
        <div className="relative shrink-0">
          <Button
            type="button"
            variant="ghost"
            size="small"
            aria-label="Добавить элемент"
            aria-expanded={tools}
            className="h-9 w-9 rounded-md hover:bg-base-raised"
            onClick={() => {
              setSlash(null);
              setTools(!tools);
            }}
          >
            <Icon glyph="add" size="16" color="dark-gray" />
          </Button>
          {tools && (
            <div className="absolute top-full left-0 z-20 w-56 max-w-[calc(100vw-3rem)] rounded-xl border border-base-border bg-base p-2 shadow-md">
              <BlockTypeSelect
                commands={entries.map(({ label, action }) => ({
                  label,
                  select: () => choose(action),
                }))}
              />
            </div>
          )}
        </div>
        <div className="relative min-w-0 flex-1">
          {!value && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-1 left-2 text-light-gray"
            >
              Напишите текст или нажмите /
            </span>
          )}
          <EditorContent
            editor={editor}
            className="markdown-content cursor-text"
          />
          {slash && (
            <BlockSuggestions
              id={id}
              active={activeOption}
              commands={filtered.map(({ label, action }) => ({
                label,
                select: () => choose(action, slash),
              }))}
              onHighlight={setActiveOption}
            />
          )}
          {selectionVisible && !slash && !tools && (
            <div className="absolute bottom-full left-0 z-20 mb-1 flex gap-1 rounded-lg border border-base-border bg-base p-1 shadow-md">
              <Button
                type="button"
                variant="ghost"
                size="small"
                aria-label="Полужирный"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => editor?.chain().focus().toggleBold().run()}
              >
                B
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="small"
                aria-label="Курсив"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => editor?.chain().focus().toggleItalic().run()}
              >
                I
              </Button>
            </div>
          )}
        </div>
        {navigation}
      </div>
      {limitReached && (
        <p role="alert" className="text-sm text-red">
          Достигнута максимальная длина блока.
        </p>
      )}
    </section>
  );
}

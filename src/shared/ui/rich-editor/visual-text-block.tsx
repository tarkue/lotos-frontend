"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import {
  EditorContent,
  getMarkRange,
  posToDOMRect,
  useEditor,
  useEditorState,
  type Editor,
  type Range,
} from "@tiptap/react";
import { Bold, Code2, Italic, Link2, Sigma, Strikethrough } from "lucide-react";
import { TaskList } from "@tiptap/extension-list";
import { TableKit } from "@tiptap/extension-table";
import { InlineMath, BlockMath } from "@tiptap/extension-mathematics";
import Image from "@tiptap/extension-image";
import { Toggle } from "../toggle";
import StarterKit from "@tiptap/starter-kit";
import { Markdown } from "@tiptap/markdown";
import HardBreak from "@tiptap/extension-hard-break";
import { Button } from "../button";
import { Icon } from "../icon";
import { visualLineBreak } from "../markdown-content/line-breaks";
import type { BlockCaret } from "./block-list";
import { BlockSuggestions } from "./block-picker";
import { blocks, type Format } from "./commands";
import { EditorTaskItem } from "./task-item";
import { EditorTable } from "./editor-table";
import { EditorCodeBlock } from "./editor-code-block";
import { EditorInputPopup } from "./editor-input-popup";
import { LinkPopup, normalizeLink } from "./link-popup";
import { useEditorPopupPosition } from "./popup-position";

type Insertion = Format | "image";
type EditorAction = Insertion | "link" | "inline-formula" | "block-formula";
type MathKind = "inlineMath" | "blockMath";
type FormulaDraft = {
  range: Range;
  kind: MathKind;
  latex: string;
  editPos?: number;
};

function normalizeFormula(value: string) {
  const latex = value.trim();
  return latex && !latex.includes("$") ? latex : undefined;
}
type Slash = { from: number; to: number; query: string };

const extensions = [
  StarterKit.configure({
    hardBreak: false,
    codeBlock: false,
    trailingNode: false,
    undoRedo: false,
    underline: false,
    link: { openOnClick: false, defaultProtocol: "https" },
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
  handle,
  focusOnMount,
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
  handle?: ReactNode;
  focusOnMount?: boolean;
  maxLength?: number;
  caret?: BlockCaret;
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
  const [formula, setFormula] = useState<FormulaDraft | null>(null);
  const [link, setLink] = useState<{
    range: Range;
    value: string;
    existing: boolean;
  } | null>(null);
  const [tools, setTools] = useState(false);
  const [pickerReady, setPickerReady] = useState(false);
  const [textSelection, setTextSelection] = useState<Range | null>(null);
  const formatPopup = useRef<HTMLDivElement>(null);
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

  const entries: { label: string; action: EditorAction }[] = [
    ...blocks.map((format) => ({ label: format.label, action: format })),
    { label: "Изображение", action: "image" },
    { label: "Ссылка", action: "link" },
    { label: "Формула в строке", action: "inline-formula" },
    { label: "Формула отдельным блоком", action: "block-formula" },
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

  function openLink(current: Editor, position?: number, href?: string) {
    const { selection, doc, schema } = current.state;
    // Select all can span the document node. Link marks belong to its text.
    const from = selection.from === 0 && doc.firstChild?.isTextblock
      ? 1 : selection.from;
    const to = selection.to === doc.content.size && doc.lastChild?.isTextblock
      ? selection.to - 1 : selection.to;
    const start = doc.resolve(position ?? from);
    const mark = schema.marks.link;
    if (!start.parent.type.allowsMarkType(mark)) return false;

    const existingHref = href ?? current.getAttributes("link").href;
    const matched = existingHref
      ? getMarkRange(start, mark, { href: existingHref })
      : undefined;
    if (position !== undefined && !matched) return false;
    const existing = Boolean(
      matched && (position !== undefined || to <= matched.to),
    );
    const range =
      existing && matched
        ? matched
        : { from, to };
    const selected = doc.textBetween(range.from, range.to, " ");
    setLink({
      range,
      existing,
      value: existing ? existingHref : (normalizeLink(selected) ?? ""),
    });
    setFormula(null);
    setTools(false);
    setSlash(null);
    return true;
  }

  function openFormula(current: Editor, kind: MathKind) {
    const { from, to } = current.state.selection;
    setLink(null);
    setFormula({
      kind,
      range: { from, to },
      latex: current.state.doc.textBetween(from, to, " "),
    });
  }

  function editFormulaAt(
    current: Editor,
    positions: number[],
    latexHint?: string,
  ) {
    for (const pos of positions) {
      if (pos < 0 || pos >= current.state.doc.content.size) continue;
      const node = current.state.doc.nodeAt(pos);
      const kind = node?.type.name;
      if (kind !== "inlineMath" && kind !== "blockMath") continue;
      const latex = String(node?.attrs.latex ?? "");
      if (latexHint !== undefined && latex.trim() !== latexHint.trim()) continue;
      setLink(null);
      setTools(false);
      setSlash(null);
      setFormula({ kind, range: { from: pos, to: pos + 1 }, latex, editPos: pos });
      return true;
    }
    return false;
  }

  function choose(insertion: EditorAction, command?: Slash | null) {
    const editor = editorRef.current;
    if (!editor) return;
    setTools(false);
    setSlash(null);
    if (command) editor.commands.deleteRange(command);
    if (insertion === "link") {
      openLink(editor);
      return;
    }
    if (insertion === "inline-formula" || insertion === "block-formula") {
      openFormula(
        editor,
        insertion === "inline-formula" ? "inlineMath" : "blockMath",
      );
      return;
    }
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
        if (
          (event.metaKey || event.ctrlKey) &&
          !event.altKey &&
          !event.shiftKey &&
          event.code === "KeyK" &&
          openLink(current)
        ) {
          event.preventDefault();
          return true;
        }
        const { selection, doc } = view.state;
        if (
          selection.$head.parent.type.name === "codeBlock" &&
          event.metaKey !== event.ctrlKey &&
          !event.altKey &&
          !event.shiftKey &&
          (event.code === "KeyA" || event.key.toLowerCase() === "a")
        ) {
          event.preventDefault();
          current.commands.setTextSelection({
            from: selection.$head.start(),
            to: selection.$head.end(),
          });
          return true;
        }

        const unmodified =
          !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey;
        // ProseMirror handles Escape as a selection command before React bubbles it.
        if (event.key === "Escape" && !slash && !tools && !link && !formula) {
          event.stopPropagation();
          onFinish();
          return true;
        }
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
      handlePaste(view, event) {
        const pasted = event.clipboardData?.getData("text/plain").trim();
        if (!pasted || pasted.startsWith("/")) return false;
        const href = normalizeLink(pasted);
        const { state } = view;
        const { empty, from, to, $from } = state.selection;
        const linkMark = state.schema.marks.link;
        if (
          !href ||
          !$from.parent.type.allowsMarkType(linkMark) ||
          state.schema.marks.code.isInSet($from.marks())
        )
          return false;

        const mark = linkMark.create({ href });
        const tr = state.tr.setMeta("preventAutolink", true);
        if (empty) {
          const activeMarks = state.storedMarks ?? $from.marks();
          tr.replaceSelectionWith(
            state.schema.text(pasted, mark.addToSet(activeMarks)),
            false,
          );
        } else {
          tr.addMark(from, to, mark);
        }
        view.dispatch(tr.scrollIntoView());
        return true;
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
      // TipTap applies autofocus on the next frame. Let it finish before
      // the picker can take focus, or its first option will immediately blur.
      if (!handle) {
        requestAnimationFrame(() => {
          if (!editor.isDestroyed) setPickerReady(true);
        });
      }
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
          if (caret?.image && hit) {
            const position = [hit.inside, hit.pos, hit.pos - 1].find(
              (pos) =>
                pos >= 0 &&
                pos < editor.state.doc.content.size &&
                editor.state.doc.nodeAt(pos)?.type.name === "image",
            );
            if (position !== undefined) {
              editor.commands.setNodeSelection(position);
              return;
            }
          }
          if (caret?.mathLatex !== undefined) {
            const positions = hit ? [hit.inside, hit.pos, hit.pos - 1, 0] : [0];
            if (editFormulaAt(editor, positions, caret.mathLatex)) return;
          }
          if (hit && editor.state.doc.resolve(hit.pos).parent.isTextblock) {
            editor.commands.setTextSelection(hit.pos);
            if (caret?.linkHref) openLink(editor, hit.pos, caret.linkHref);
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
      const { empty, from, to } = editor.state.selection;
      setTextSelection(empty ? null : { from, to });
      const currentCommand = commandAtCursor(editor);
      setSlash((previous) =>
        previous?.from === currentCommand?.from ? currentCommand : null,
      );
    },
    onBlur({ event }) {
      setSlash(null);
      if (event.relatedTarget instanceof Node && formatPopup.current?.contains(event.relatedTarget)) return;
      setTextSelection(null);
    },
  });

  const showFormatPopup = Boolean(
    textSelection && !slash && !tools && !link && formula === null,
  );
  useEditorPopupPosition(formatPopup, {
    open: showFormatPopup,
    itemCount: marks.length + 2,
    preferredWidth: 208,
    maxHeight: 100,
    getAnchorRect: () =>
      editor && textSelection
        ? posToDOMRect(editor.view, textSelection.from, textSelection.to)
        : undefined,
  });

  const active = useEditorState({
    editor,
    selector: ({ editor }) => ({
      marks: marks.map(({ name }) => Boolean(editor?.isActive(name))),
      inlineFormula: editor?.isActive("inlineMath") ?? false,
      link: editor?.isActive("link") ?? false,
    }),
  });

  function applyFormula(latex: string) {
    if (!editor || !formula) return;
    const { kind, range, editPos } = formula;
    const chain = editor.chain().focus();
    const updated =
      editPos === undefined
        ? chain.insertContentAt(range, { type: kind, attrs: { latex } }).run()
        : kind === "inlineMath"
          ? chain.updateInlineMath({ pos: editPos, latex }).run()
          : chain.updateBlockMath({ pos: editPos, latex }).run();
    if (updated) setFormula(null);
  }

  function applyLink(href: string | null) {
    if (!link || !editor) return;
    const { range } = link;
    const chain = editor.chain().focus().setTextSelection(range);
    if (href === null) chain.unsetLink().run();
    else if (range.from !== range.to) chain.setLink({ href }).run();
    else {
      chain
        .insertContent({
          type: "text",
          text: href,
          marks: [{ type: "link", attrs: { href } }],
        })
        .run();
    }
    setLink(null);
  }

  return (
    <section
      aria-label={label}
      className="relative min-w-0 flex-1"
      onKeyDown={(event) => {
        if (event.key !== "Escape" || event.defaultPrevented) return;
        event.preventDefault();
        event.stopPropagation();
        if (link) setLink(null);
        else if (formula !== null) setFormula(null);
        else if (tools) {
          setTools(false);
          editor?.view.focus();
          return;
        } else return onFinish();
        editor?.commands.focus();
      }}
    >
      <div className="editor-block-row flex min-w-0 items-start">
        {handle ?? (
          <div
            ref={pickerRef}
            className={pickerReady ? "relative shrink-0" : "invisible shrink-0"}
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget))
                setTools(false);
            }}
            onKeyDown={(event) => {
              if (!tools) return;
              if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key))
                return;
              event.preventDefault();
              const step = event.key === "ArrowDown" ? 1 : -1;
              setActiveOption((index) =>
                event.key === "Home"
                  ? 0
                  : event.key === "End"
                    ? entries.length - 1
                    : (index + step + entries.length) % entries.length,
              );
            }}
          >
            <Button
              type="button"
              variant="ghost"
              size="small"
              aria-label="Добавить элемент"
              disabled={!pickerReady}
              aria-haspopup="listbox"
              aria-expanded={tools}
              aria-controls={tools ? `${id}-picker` : undefined}
              className="editor-block-control size-6 any-pointer-coarse:size-11 rounded-md text-dark-gray transition-opacity"
              onClick={() => {
                setSlash(null);
                setActiveOption(0);
                setTools(!tools);
              }}
            >
              <Icon glyph="add" size="16" color="dark-gray" />
            </Button>
            {tools && (
              <BlockSuggestions
                id={`${id}-picker`}
                focusActive
                active={activeOption}
                commands={entries.map(({ label, action }) => ({
                  label,
                  select: () => choose(action),
                }))}
                onHighlight={setActiveOption}
              />
            )}
          </div>
        )}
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
            onClick={(event) => {
              const current = editorRef.current;
              if (!current || !(event.target instanceof Element)) return;
              const math = event.target.closest(
                '[data-type="inline-math"], [data-type="block-math"]',
              );
              if (math) {
                const hit = current.view.posAtCoords({
                  left: event.clientX,
                  top: event.clientY,
                });
                const pos = current.view.posAtDOM(math, 0);
                const positions = hit
                  ? [hit.inside, pos, hit.pos, pos - 1]
                  : [pos, pos - 1];
                const latex = math.getAttribute("data-latex") ?? undefined;
                if (editFormulaAt(current, positions, latex))
                  event.preventDefault();
                return;
              }
              const anchor = event.target.closest("a[href]");
              const href = anchor?.getAttribute("href");
              if (!anchor || !href) return;
              if (openLink(current, current.view.posAtDOM(anchor, 0), href))
                event.preventDefault();
            }}
            className="markdown-content cursor-text [&_.tableWrapper]:overflow-x-auto [&_.tiptap-mathematics-render]:max-w-full [&_.tiptap-mathematics-render]:overflow-auto"
          />
          {link && editor && (
            <LinkPopup
              key={`${link.range.from}:${link.range.to}:${link.value}`}
              initialValue={link.value}
              existing={link.existing}
              getAnchorRect={() => editor.view.coordsAtPos(link.range.from, 1)}
              onApply={applyLink}
              onClose={(restoreFocus) => {
                setLink(null);
                if (restoreFocus) editor.commands.focus();
              }}
            />
          )}
          {formula && editor && (
            <EditorInputPopup
              key={`${formula.kind}:${formula.range.from}:${formula.range.to}`}
              icon={Sigma}
              label={
                formula.editPos === undefined
                  ? "Вставить формулу"
                  : "Редактировать формулу"
              }
              inputLabel="Формула LaTeX"
              placeholder="a^2 + b^2"
              applyLabel="Применить формулу"
              initialValue={formula.latex}
              getAnchorRect={() => {
                const node =
                  formula.editPos === undefined
                    ? null
                    : editor.view.nodeDOM(formula.editPos);
                return node instanceof Element
                  ? node.getBoundingClientRect()
                  : posToDOMRect(editor.view, formula.range.from, formula.range.to);
              }}
              normalize={normalizeFormula}
              onApply={applyFormula}
              onDismiss={() => setFormula(null)}
            />
          )}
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
      </div>
      {showFormatPopup && (
        <div
          ref={formatPopup}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setTextSelection(null);
          }}
          onKeyDown={(event) => {
            if (event.key !== "Escape") return;
            event.preventDefault();
            event.stopPropagation();
            setTextSelection(null);
            editor?.commands.focus();
          }}
          role="group"
          aria-label="Форматирование текста"
          className="absolute z-30 flex flex-wrap items-center gap-0.5 overflow-y-auto rounded-md border border-base-border bg-base p-0.5 shadow-md any-pointer-coarse:grid any-pointer-coarse:grid-cols-3 any-pointer-coarse:justify-items-center any-pointer-coarse:[&>button]:size-11"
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
            onPressedChange={() => editor && openLink(editor)}
          >
            <Link2 size={16} />
          </Toggle>
          <Toggle
            type="button"
            aria-label="Формула в строке"
            title="Формула в строке"
            pressed={active?.inlineFormula ?? false}
            onMouseDown={(event) => event.preventDefault()}
            onPressedChange={() => editor && openFormula(editor, "inlineMath")}
          >
            <Sigma size={16} />
          </Toggle>
        </div>
      )}
      {limitReached && (
        <p role="alert" className="text-sm text-red">
          Достигнута максимальная длина блока.
        </p>
      )}
    </section>
  );
}

"use client";

import { CodeBlockLowlight } from "@tiptap/extension-code-block-lowlight";
import {
  NodeViewContent,
  NodeViewWrapper,
  ReactNodeViewRenderer,
  type NodeViewProps,
} from "@tiptap/react";
import { common, createLowlight } from "lowlight";
import { useState } from "react";
import { Select } from "../select";
import { CodeWithLineNumbers } from "../markdown-content/numbered-code";

const lowlight = createLowlight(common);
const languageNames: Record<string, string> = {
  bash: "Bash",
  c: "C",
  cpp: "C++",
  csharp: "C#",
  css: "CSS",
  go: "Go",
  graphql: "GraphQL",
  java: "Java",
  javascript: "JavaScript",
  json: "JSON",
  kotlin: "Kotlin",
  markdown: "Markdown",
  php: "PHP",
  python: "Python",
  "python-repl": "Python REPL",
  r: "R",
  ruby: "Ruby",
  rust: "Rust",
  sql: "SQL",
  swift: "Swift",
  typescript: "TypeScript",
  xml: "HTML / XML",
  yaml: "YAML",
};

const languages = [
  { value: "plaintext", label: "Обычный текст" },
  ...lowlight
    .listLanguages()
    .filter((name) => name !== "plaintext")
    .map((value) => ({
      value,
      label: languageNames[value] ?? value[0].toUpperCase() + value.slice(1),
    }))
    .sort((left, right) => left.label.localeCompare(right.label)),
];

type Indentation = 2 | 4;

const indentationOptions = [
  { value: "4", label: "4" },
  { value: "2", label: "2" },
];
const indentationPreferences = new Map<string, Indentation>();

function languageIndentation(language: string): Indentation {
  const preferred = indentationPreferences.get(language);
  if (preferred) return preferred;
  try {
    return window.localStorage.getItem(`lotos:code-indent:${language}`) === "2"
      ? 2
      : 4;
  } catch {
    return 4;
  }
}

function IndentationSelect({
  language,
  onChange,
}: {
  language: string;
  onChange: () => void;
}) {
  const [indentation, setIndentation] = useState(() =>
    languageIndentation(language),
  );

  return (
    <div className="inline-flex items-center gap-2">
      <span className="text-[11px] leading-4 text-base-dark-gray">Отступ</span>
      <Select
        aria-label="Размер отступа в пробелах"
        className="code-indent-select w-[3.25rem] text-[11px] leading-4"
        classNamePrefix="code-indent"
        isSearchable={false}
        menuPlacement="auto"
        value={indentationOptions.find(
          ({ value }) => value === String(indentation),
        )}
        options={indentationOptions}
        onChange={(option) => {
          if (!option) return;
          const next = option.value === "2" ? 2 : 4;
          indentationPreferences.set(language, next);
          setIndentation(next);
          try {
            window.localStorage.setItem(
              `lotos:code-indent:${language}`,
              String(next),
            );
          } catch {
            // Keep the in-memory preference when browser storage is unavailable.
          }
          onChange();
        }}
      />
    </div>
  );
}

function EditorCodeView({ node, updateAttributes, editor }: NodeViewProps) {
  const language = String(node.attrs.language || "plaintext");
  const selected = languages.find(({ value }) => value === language);

  return (
    <NodeViewWrapper className="rounded-lg border border-base-border bg-base">
      <div
        contentEditable={false}
        className="relative z-10 flex flex-wrap justify-end gap-1 border-b border-base-border px-2 py-1"
      >
        <Select
          aria-label="Язык программирования"
          className="min-w-0 w-44 max-w-full text-sm"
          value={selected ?? { value: language, label: language }}
          options={languages}
          menuPlacement="auto"
          maxMenuHeight={180}
          onChange={(option) => {
            if (!option) return;
            updateAttributes({ language: option.value });
            editor.commands.focus();
          }}
        />
      </div>
      <CodeWithLineNumbers lineCount={node.textContent.split("\n").length}>
        <NodeViewContent<"pre"> as="pre" style={{ whiteSpace: "pre" }} />
      </CodeWithLineNumbers>
      <div
        contentEditable={false}
        className="relative z-10 flex justify-end rounded-b-[7px] bg-primary-subtitle px-2 py-0.5"
      >
        <IndentationSelect
          key={language}
          language={language}
          onChange={() => editor.commands.focus()}
        />
      </div>
    </NodeViewWrapper>
  );
}

export const EditorCodeBlock = CodeBlockLowlight.extend({
  addKeyboardShortcuts() {
    const shortcuts = this.parent?.() ?? {};
    const { options, type } = this;
    const indent = (key: "Tab" | "Shift-Tab") => {
      const command = shortcuts[key];
      return (context: Parameters<NonNullable<typeof command>>[0]) => {
        const { parent } = context.editor.state.selection.$from;
        if (parent.type !== type) return false;
        options.tabSize = languageIndentation(
          String(parent.attrs.language || "plaintext"),
        );
        return command?.(context) ?? false;
      };
    };

    return {
      ...shortcuts,
      Tab: indent("Tab"),
      "Shift-Tab": indent("Shift-Tab"),
    };
  },

  addNodeView() {
    return ReactNodeViewRenderer(EditorCodeView, {
      contentDOMElementTag: "code",
    });
  },
}).configure({
  lowlight,
  defaultLanguage: "plaintext",
  enableTabIndentation: true,
  tabSize: 4,
});

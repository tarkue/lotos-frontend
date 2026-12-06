"use client";

import { CodeBlockLowlight } from "@tiptap/extension-code-block-lowlight";
import {
  NodeViewContent,
  NodeViewWrapper,
  ReactNodeViewRenderer,
  type NodeViewProps,
} from "@tiptap/react";
import { common, createLowlight } from "lowlight";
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

function EditorCodeView({ node, updateAttributes, editor }: NodeViewProps) {
  const language = String(node.attrs.language || "plaintext");
  const selected = languages.find(({ value }) => value === language);

  return (
    <NodeViewWrapper className="rounded-lg border border-base-border bg-base">
      <div
        contentEditable={false}
        className="relative z-10 flex justify-end border-b border-base-border px-2 py-1"
      >
        <Select
          aria-label="Язык программирования"
          className="w-full max-w-44 text-sm"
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
    </NodeViewWrapper>
  );
}

export const EditorCodeBlock = CodeBlockLowlight.extend({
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

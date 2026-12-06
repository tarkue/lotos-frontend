"use client";

import { useMemo } from "react";
import CodeMirror, { EditorView, type Extension } from "@uiw/react-codemirror";
import { StreamLanguage } from "@codemirror/language";
import { lua } from "@codemirror/legacy-modes/mode/lua";
import { javascript } from "@codemirror/lang-javascript";

const languages = new Map<string, Extension>([
  ["javascript", javascript()],
  ["lua", StreamLanguage.define(lua)],
]);

export default function CodeEditor({
  value,
  onChange,
  language,
  label,
  readOnly,
}: {
  value: string;
  onChange: (source: string) => void;
  language: string;
  label: string;
  readOnly?: boolean;
}) {
  const extensions = useMemo(
    () => [
      EditorView.lineWrapping,
      EditorView.contentAttributes.of({ "aria-label": label }),
      languages.get(language) ?? [],
    ],
    [label, language],
  );
  return (
    <CodeMirror
      value={value}
      onChange={onChange}
      readOnly={readOnly}
      height="12rem"
      extensions={extensions}
      className="min-w-0 overflow-hidden rounded-lg border border-base-border text-left text-sm"
    />
  );
}

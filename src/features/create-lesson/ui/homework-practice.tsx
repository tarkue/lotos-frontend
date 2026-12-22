import { useState } from "react";
import { Button } from "@/src/shared/ui/button";
import { H5pEditor } from "@/src/shared/ui/rich-editor/h5p-editor";
import { h5pSource } from "@/src/shared/ui/markdown-content/h5p-value";

export function HomeworkPractice({
  description,
  onChange,
}: {
  description: string;
  onChange: (value: string) => void;
}) {
  const [mode, setMode] = useState<"package" | "true-false">();
  const prefix = description ? description + "\n\n" : "";
  return mode ? (
    <H5pEditor
      initial={mode === "package" ? { type: "package", id: "" } : undefined}
      applyLabel="Вставить упражнение"
      maxBlockLength={5000 - prefix.length}
      onCancel={() => setMode(undefined)}
      onApply={(activity) => {
        onChange(prefix + "```h5p\n" + h5pSource(activity) + "\n```");
        setMode(undefined);
      }}
    />
  ) : (
    <div className="space-y-2">
      <p className="text-sm">
        H5P для самопроверки в описании. Баллы не влияют на оценку.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="secondary"
          onClick={() => setMode("true-false")}
        >
          Верно / неверно
        </Button>
        <Button
          type="button"
          variant="secondary"
          onClick={() => setMode("package")}
        >
          Пакет H5P
        </Button>
      </div>
    </div>
  );
}

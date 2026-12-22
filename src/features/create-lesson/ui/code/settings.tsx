"use client";

import {
  CodeEditor,
  sourceError,
  RuntimeHelp,
  codeError,
} from "@/src/entity/homework";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/src/shared/api";
import type {
  CodeHomework,
  Runtime,
} from "@/src/shared/api/dto/code-homework.dto";
import { Button } from "@/src/shared/ui/button";
import { Select } from "@/src/shared/ui/select";
import { ExamplesEditor } from "./examples-editor";

function newCodeHomework(): CodeHomework {
  return {
    runtime: { language: "", version: "", profile: "" },
    starter: "",
    public: [{ stdin: "", stdout: "" }],
    hidden: [],
  };
}

export function useCodeHomeworkDraft(enabled: boolean) {
  const [initial] = useState(newCodeHomework);
  const [value, onChange] = useState(initial);
  const query = useQuery({
    enabled,
    queryKey: ["code-homework", "runtimes"],
    queryFn: () => api.teacher.codeRuntimes(),
    retry: false,
    staleTime: 60000,
  });
  const ready =
    query.isSuccess &&
    !sourceError(value.starter) &&
    query.data.some(
      (r) =>
        r.language === value.runtime.language &&
        r.version === value.runtime.version &&
        r.profile === value.runtime.profile,
    );
  return { value, onChange, query, ready, dirty: value !== initial };
}

export function CodeSettings({
  value,
  onChange,
  query,
}: ReturnType<typeof useCodeHomeworkDraft>) {
  if (query.isPending) return <p role="status">Загрузка доступных языков…</p>;
  if (query.isError || !query.data.length)
    return (
      <div role="status" className="space-y-2">
        <p>
          {query.isError
            ? codeError(query.error)
            : "В среде выполнения пока нет установленных языков."}
        </p>
        <Button
          type="button"
          variant="secondary"
          onClick={() => query.refetch()}
        >
          Обновить список
        </Button>
      </div>
    );
  const runtimes = query.data;
  const runtime = value.runtime;
  const versions = runtimes.filter((r) => r.language === runtime.language);
  const profiles = versions.filter((r) => r.version === runtime.version);
  const choices = { language: runtimes, version: versions, profile: profiles };
  const labels = {
    language: "Язык",
    version: "Версия среды",
    profile: "Профиль выполнения",
  };

  function select(key: keyof Runtime, selected: string) {
    const next = { ...runtime, [key]: selected };
    if (key === "language") next.version = "";
    if (key !== "profile") next.profile = "";
    if (key === "version") {
      const matching = versions.filter((r) => r.version === selected);
      if (matching.length === 1) next.profile = matching[0].profile;
    }
    onChange({ ...value, runtime: next });
  }

  return (
    <div className="min-w-0 space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {(["language", "version", "profile"] as const).map((key) => {
          const options = [...new Set(choices[key].map((r) => r[key]))].map(
            (v) => ({ label: v, value: v }),
          );
          return (
            <div className="min-w-0" key={key}>
              <label htmlFor={`code-${key}`}>{labels[key]}</label>
              <Select
                inputId={`code-${key}`}
                options={options}
                value={options.find((o) => o.value === runtime[key]) ?? null}
                placeholder="Выберите…"
                isDisabled={!options.length}
                onChange={(v) => v && select(key, v.value)}
              />
            </div>
          );
        })}
      </div>
      <RuntimeHelp runtime={runtime} />
      <div className="space-y-1">
        <p>Стартовый код</p>
        <CodeEditor
          label="Стартовый код"
          value={value.starter}
          onChange={(starter) => onChange({ ...value, starter })}
        />
      </div>
      <ExamplesEditor
        examples={value.public}
        onChange={(examples) => onChange({ ...value, public: examples })}
      />
      <ExamplesEditor
        hidden
        examples={value.hidden}
        onChange={(examples) => onChange({ ...value, hidden: examples })}
      />
    </div>
  );
}

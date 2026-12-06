"use client";

import { useId, useState } from "react";
import { Button } from "../button";
import { Input } from "../input";
import { Label } from "../label";
import { Select } from "../select";
import { TextArea } from "../textarea";
import { LumiEditor } from "./lumi-editor";
import {
  activityIdPattern,
  maxH5pQuestionLength,
  h5pSource,
  type H5pContent,
} from "../markdown-content/h5p-value";

const legacyModes = [
  { value: "true-false", label: "Верно / неверно" },
  { value: "package", label: "Опубликованный пакет" },
];
const answers = [
  { value: "true", label: "Верно" },
  { value: "false", label: "Неверно" },
];

export function H5pEditor({
  initial,
  courseId,
  applyLabel,
  maxBlockLength,
  onApply,
  onCancel,
}: {
  initial?: H5pContent;
  courseId?: number;
  applyLabel: string;
  maxBlockLength?: number;
  onApply: (activity: H5pContent) => void;
  onCancel: () => void;
}) {
  const fieldId = useId();
  const lumiEnabled = Boolean(
    courseId && process.env.NEXT_PUBLIC_H5P_LUMI_ORIGIN,
  );
  const modes =
    lumiEnabled || initial?.type === "lumi"
      ? [{ value: "lumi", label: "Редактор Lumi H5P" }, ...legacyModes]
      : legacyModes;
  const [lumi, setLumi] = useState(
    initial?.type === "lumi" ? initial : undefined,
  );
  const [mode, setMode] = useState<H5pContent["type"]>(
    initial?.type ?? (lumiEnabled ? "lumi" : "true-false"),
  );
  const [question, setQuestion] = useState(
    initial?.type === "true-false" ? initial.question : "",
  );
  const [correct, setCorrect] = useState(
    initial?.type === "true-false" ? String(initial.correct) : "",
  );
  const [packageId, setPackageId] = useState(
    initial?.type === "package" ? initial.id : "",
  );

  function getActivity(): H5pContent | undefined {
    if (mode === "lumi") return lumi;
    if (mode === "package") {
      const id = packageId.trim();
      if (activityIdPattern.test(id)) return { type: mode, id };
      return;
    }
    if (question.trim() && (correct === "true" || correct === "false")) {
      return {
        type: mode,
        question: question.trim(),
        correct: correct === "true",
      };
    }
  }

  const activity = getActivity();
  const tooLong =
    activity &&
    maxBlockLength !== undefined &&
    ("```h5p\n" + h5pSource(activity) + "\n```").length > maxBlockLength;
  return (
    <section
      aria-label="Редактор H5P"
      className="min-w-0 space-y-4 rounded-xl border border-base-border bg-base p-4 sm:p-5"
    >
      <div className="space-y-2">
        <Label htmlFor={fieldId + "-type"}>Тип упражнения H5P</Label>
        <Select
          inputId={fieldId + "-type"}
          instanceId={fieldId + "-type"}
          options={modes}
          value={modes.find((option) => option.value === mode)}
          isSearchable={false}
          onChange={(option) =>
            setMode(
              option?.value === "lumi"
                ? "lumi"
                : option?.value === "package"
                  ? "package"
                  : "true-false",
            )
          }
        />
      </div>
      {mode === "lumi" ? (
        <>
          {lumi?.title && (
            <p className="text-sm text-dark-gray">{lumi.title}</p>
          )}
          {lumiEnabled ? (
            <LumiEditor
              courseId={courseId}
              contentId={lumi?.id}
              onSaved={setLumi}
            />
          ) : (
            <p role="status" className="text-sm text-dark-gray">
              Редактор Lumi не настроен.
            </p>
          )}
        </>
      ) : mode === "true-false" ? (
        <>
          <div className="space-y-2">
            <Label htmlFor={fieldId + "-question"}>Утверждение</Label>
            <TextArea
              id={fieldId + "-question"}
              value={question}
              maxLength={maxH5pQuestionLength}
              onChange={(event) => setQuestion(event.target.value)}
              placeholder="Например, Луна вращается вокруг Земли"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor={fieldId + "-answer"}>Правильный ответ</Label>
            <Select
              inputId={fieldId + "-answer"}
              instanceId={fieldId + "-answer"}
              placeholder="Выберите ответ"
              options={answers}
              value={answers.find((option) => option.value === correct) ?? null}
              isSearchable={false}
              onChange={(option) => setCorrect(option?.value ?? "")}
            />
          </div>
        </>
      ) : (
        <div className="space-y-2">
          <Label htmlFor={fieldId + "-package"}>Идентификатор пакета</Label>
          <Input
            id={fieldId + "-package"}
            value={packageId}
            maxLength={64}
            onChange={(event) => setPackageId(event.target.value)}
            placeholder="Например, fractions"
            aria-describedby={fieldId + "-help"}
          />
          <p id={fieldId + "-help"} className="text-sm text-dark-gray">
            Создайте или измените пакет в{" "}
            <a
              className="text-primary underline"
              href="https://app.lumi.education/"
              target="_blank"
              rel="noreferrer"
            >
              Lumi
            </a>{" "}
            или в банке контента Moodle. Введите идентификатор, который
            администратор присвоил пакету при публикации.
          </p>
        </div>
      )}
      {tooLong && (
        <p role="alert" className="text-sm text-red">
          Сократите текст, чтобы упражнение поместилось в уроке.
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="muted" onClick={onCancel}>
          Отмена
        </Button>
        <Button
          type="button"
          disabled={!activity || tooLong}
          onClick={() => activity && onApply(activity)}
        >
          {applyLabel}
        </Button>
      </div>
    </section>
  );
}

"use client";

import { QuestionEditor } from "@/src/entity/question";
import {
  questionDraft,
  saveQuestions,
  validateQuestions,
  type QuestionDraft,
} from "@/src/entity/question/models/question-draft";
import type { Material } from "@/src/entity/material/models/material";
import { api } from "@/src/shared/api";
import { Button } from "@/src/shared/ui/button";
import { Input } from "@/src/shared/ui/input";
import { Label } from "@/src/shared/ui/label";
import { useModalDraft } from "@/src/shared/ui/modal";
import { Typography } from "@/src/shared/ui/typography";
import { toast } from "@/src/shared/ui/toast";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";

function emptyQuestion(): QuestionDraft {
  return {
    title: "",
    fields: Array.from({ length: 4 }, () => ({ title: "", isTrue: false })),
  };
}

type Step = "settings" | number;
type Loading = "loading" | "ready" | "error";

export function EditTestForm({
  material,
  courseId,
  moduleId,
}: {
  material: Material;
  courseId: number;
  moduleId: number;
}) {
  const existingId = material.tests?.[0]?.id;
  const [baseline, setBaseline] = useState({
    questions: [] as QuestionDraft[],
    count: "1",
    minutes: "5",
  });
  const [loading, setLoading] = useState<Loading>(
    existingId ? "loading" : "ready",
  );
  const [reload, setReload] = useState(0);
  const [step, setStep] = useState<Step>(existingId ? 0 : "settings");
  const [questions, setQuestions] = useState<QuestionDraft[]>([]);
  const [count, setCount] = useState("1");
  const [minutes, setMinutes] = useState("5");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const createdId = useRef<number | undefined>(undefined);
  const originalSeconds = useRef<number | null>(null);
  const scroll = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const id = useId();
  const closeSaved = useModalDraft(
    loading === "ready" &&
      (count !== baseline.count ||
        minutes !== baseline.minutes ||
        JSON.stringify(questions) !== JSON.stringify(baseline.questions)),
  );

  useEffect(() => {
    if (existingId === undefined) return;
    let current = true;
    api.test.getTest(courseId, moduleId, material.id, existingId).then(
      (test) => {
        if (!current) return;
        const seconds = test.time_limit_seconds ?? null;
        originalSeconds.current = seconds;
        const initial = {
          questions: test.questions.map(questionDraft),
          count: String(Math.max(test.num_questions, test.questions.length, 1)),
          minutes: seconds === null ? "" : String(seconds / 60),
        };
        setBaseline(initial);
        setQuestions(initial.questions);
        setCount(initial.count);
        setMinutes(initial.minutes);
        setLoading("ready");
      },
      () => {
        if (current) setLoading("error");
      },
    );
    return () => {
      current = false;
    };
  }, [courseId, existingId, material.id, moduleId, reload]);

  const savedCount = questions.filter(
    (question) => question.id !== undefined,
  ).length;
  const total = Math.max(savedCount, Number(count) || 1);
  const settings = step === "settings";
  const index = settings ? 0 : step;
  const question = questions[index] ?? emptyQuestion();

  function navigate(next: Step) {
    setStep(next);
    setError("");
    scroll.current?.scrollTo({ top: 0 });
  }

  function readSettings() {
    const questionCount = Number(count);
    const seconds = minutes.trim()
      ? Math.round(Number(minutes.replace(",", ".")) * 60)
      : null;
    if (
      !Number.isSafeInteger(questionCount) ||
      questionCount < 1 ||
      questionCount < savedCount
    ) {
      setError(
        savedCount
          ? `Минимум ${savedCount} — столько вопросов уже сохранено.`
          : "Укажите целое число вопросов от 1.",
      );
      return;
    }
    if (
      seconds === null
        ? originalSeconds.current !== null
        : !Number.isSafeInteger(seconds) || seconds < 60
    ) {
      setError("Укажите время от 1 минуты.");
      return;
    }
    return { questionCount, seconds };
  }

  function updateQuestion(updates: Partial<QuestionDraft>) {
    setQuestions((previous) => {
      const next = previous.slice();
      next[index] = { ...(previous[index] ?? emptyQuestion()), ...updates };
      return next;
    });
  }

  async function save() {
    if (saving || loading !== "ready") return;
    const values = readSettings();
    if (!values) {
      setStep("settings");
      scroll.current?.scrollTo({ top: 0 });
      return;
    }
    const { questionCount, seconds } = values;
    const drafts = questions.slice(0, questionCount);
    const missing = drafts.findIndex((question) => !question);
    if (missing !== -1 || drafts.length < questionCount) {
      const firstMissing = missing === -1 ? drafts.length : missing;
      navigate(firstMissing);
      setError(`Вопрос ${firstMissing + 1}: введите текст.`);
      return;
    }
    const issue = validateQuestions(drafts);
    if (issue) {
      navigate(issue.index);
      setError(issue.message);
      return;
    }

    setSaving(true);
    setError("");
    try {
      let testId = existingId ?? createdId.current;
      if (!testId) {
        const test = await api.test.createTest(
          courseId,
          moduleId,
          material.id,
          {
            num_questions: questionCount,
            time_limit_seconds: seconds,
            status: "draft",
            title: material.title?.trim() || String(material.id),
            pass_threshold: 100,
          },
        );
        testId = test.id;
        createdId.current = testId;
      }
      await saveQuestions(
        [courseId, moduleId, material.id, testId],
        drafts,
        (position, saved) => {
          setQuestions((previous) => {
            const next = previous.slice();
            next[position] = saved;
            return next;
          });
        },
      );
      await api.test.updateTest(courseId, moduleId, material.id, testId, {
        num_questions: questionCount,
        time_limit_seconds: seconds,
        status: "published",
      });
      toast({ title: "Тест сохранён" });
      closeSaved();
      router.refresh();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Не удалось сохранить тест.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading !== "ready") {
    return (
      <div className="p-4 sm:p-6">
        {loading === "loading" ? (
          <p role="status">Загружаем вопросы…</p>
        ) : (
          <>
            <p role="alert" className="mb-3">
              Не удалось загрузить вопросы теста.
            </p>
            <Button
              type="button"
              variant="muted"
              onClick={() => {
                setLoading("loading");
                setReload((attempt) => attempt + 1);
              }}
            >
              Повторить
            </Button>
          </>
        )}
      </div>
    );
  }

  return (
    <fieldset
      disabled={saving}
      className="flex min-h-0 min-w-0 flex-1 flex-col"
    >
      <nav
        aria-label="Шаги редактирования теста"
        className="flex shrink-0 flex-wrap items-center gap-1 border-b border-base-border px-4 py-2 sm:px-6"
      >
        <Button
          type="button"
          variant={settings ? "muted" : "ghost"}
          size="small"
          className="rounded-md"
          aria-current={settings ? "step" : undefined}
          onClick={() => navigate("settings")}
        >
          Настройки
        </Button>
        <Button
          type="button"
          variant={settings ? "ghost" : "muted"}
          size="small"
          className="rounded-md"
          aria-current={settings ? undefined : "step"}
          onClick={() => {
            if (settings && readSettings()) navigate(0);
          }}
        >
          Вопросы
        </Button>
      </nav>
      <div
        ref={scroll}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-5 sm:px-6 sm:py-6"
      >
        {settings ? (
          <div className="max-w-md space-y-4">
            <Typography.Subtitle>Настройки теста</Typography.Subtitle>
            <div className="space-y-1">
              <Label htmlFor={`${id}-minutes`}>Время на прохождение, мин</Label>
              <Input
                id={`${id}-minutes`}
                inputMode="decimal"
                value={minutes}
                placeholder="Без ограничения"
                onChange={(event) => setMinutes(event.currentTarget.value)}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`${id}-count`}>Количество вопросов</Label>
              <Input
                id={`${id}-count`}
                type="number"
                min={Math.max(1, savedCount)}
                value={count}
                onChange={(event) => setCount(event.currentTarget.value)}
              />
            </div>
          </div>
        ) : (
          <QuestionEditor
            key={index}
            question={question}
            number={index + 1}
            total={total}
            onChange={updateQuestion}
          />
        )}
      </div>
      <footer className="shrink-0 border-t border-base-border bg-base px-4 py-3 sm:px-6">
        {error && (
          <p role="alert" className="mb-2 text-sm text-red">
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {!settings && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => navigate(index === 0 ? "settings" : index - 1)}
              >
                Назад
              </Button>
            )}
            {(settings || index + 1 < total) && (
              <Button
                type="button"
                variant="muted"
                onClick={() => {
                  if (settings) {
                    if (readSettings()) navigate(0);
                  } else {
                    navigate(index + 1);
                  }
                }}
              >
                Далее
              </Button>
            )}
          </div>
          <Button type="button" loading={saving} onClick={save}>
            Сохранить
          </Button>
        </div>
      </footer>
    </fieldset>
  );
}

"use client";

import { ModuleProps } from "@/src/entity/module";
import { QuestionField } from "@/src/entity/question";
import { api } from "@/src/shared/api";
import {
  questionDraft,
  saveQuestions,
  type QuestionDraft as Question,
} from "@/src/entity/question/models/question-draft";
import { MaterialType } from "@/src/shared/api/exports";
import { formatEndpoint } from "@/src/shared/libs/endpoint";
import { Endpoint } from "@/src/shared/models/endpoint-enum";
import { Button } from "@/src/shared/ui/button";
import { RichEditor } from "@/src/shared/ui/rich-editor";
import { Input } from "@/src/shared/ui/input";
import { Label } from "@/src/shared/ui/label";
import { useModals } from "@/src/shared/ui/modal";
import { toast } from "@/src/shared/ui/toast";
import { isAxiosError } from "axios";
import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";

type Mode = "init" | "ai" | "hand";

function testErrorMessage(error: unknown) {
  if (
    isAxiosError(error) &&
    error.response?.status === 403 &&
    error.response.data?.detail === "You don't have access to this course"
  ) {
    return "Создатель курса или его редактор может добавлять тесты.";
  }
  return error instanceof Error ? error.message : "Неизвестная ошибка";
}

export const AddTestForm = ({ module }: ModuleProps) => {
  const [mode, setMode] = useState<Mode>("init");
  const [saving, setSaving] = useState(false);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const { clear } = useModals();
  const router = useRouter();

  const [materialId, setMaterialId] = useState<number>();
  const [testId, setTestId] = useState<number>();
  const [answersCount, setAnswersCount] = useState<number>();
  const [time, setTime] = useState<number>();

  const createEmptyQuestion = useCallback(
    (): Question => ({
      title: "",
      fields: Array(4)
        .fill(null)
        .map(() => ({
          title: "",
          isTrue: false,
        })),
    }),
    [],
  );

  const currentQuestion = useMemo(
    () => questions[currentQuestionIndex] || createEmptyQuestion(),
    [questions, currentQuestionIndex, createEmptyQuestion],
  );

  const handleNumeric = (value: string) => {
    if (value === "") return undefined;
    const n = parseInt(value);
    return isNaN(n) ? undefined : n;
  };

  const validate = useCallback(() => {
    if (!time || !answersCount) {
      toast({
        title: "Не все поля заполнены",
        description: "Необходимо указать время и количество вопросов",
        variant: "warning",
      });
      return false;
    }

    if (time < 5) {
      toast({
        title: "Неправильное время",
        description: "Время на прохождение теста не может быть меньше 5 минут",
        variant: "warning",
      });
      return false;
    }

    if (answersCount < 1) {
      toast({
        title: "Количество вопросов не указано",
        description: "Должен быть хотя бы один вопрос",
        variant: "warning",
      });
      return false;
    }

    return true;
  }, [time, answersCount]);

  const handleAi = async () => {
    if (!validate()) return;

    try {
      toast({ title: "Создание материала..." });

      // Создаем материал типа TEST
      const materialRes = await api.teacher.createMaterial(
        module.course_id,
        module.id,
        {
          type: MaterialType.DOCUMENT,
          title: `Тест: ${module.title}`,
          position: (module.materials?.length || 0) + 1,
        },
      );

      const newMaterialId = materialRes.id;
      setMaterialId(newMaterialId);

      toast({ title: "Генерация теста..." });

      const res = await api.ai.generateTest(
        module.course_id,
        module.id,
        newMaterialId,
        {
          num_questions: answersCount!,
          time_limit_minutes: time!,
          target_material_id: newMaterialId,
        },
      );

      setTestId(res.id);

      setQuestions(res.questions.map(questionDraft));
      setMode("ai");
      setCurrentQuestionIndex(0);
      toast({ title: "Тест сгенерирован 🎉" });
    } catch (error) {
      console.error("Ошибка генерации теста:", error);
      toast({
        title: "Ошибка генерации теста",
        description: testErrorMessage(error),
        variant: "warning",
      });
    }
  };

  const handleHand = async () => {
    if (!validate()) return;

    try {
      toast({ title: "Создание материала..." });

      // Создаем материал типа TEST
      const materialRes = await api.teacher.createMaterial(
        module.course_id,
        module.id,
        {
          type: MaterialType.DOCUMENT,
          title: `Тест: ${module.title}`,
          position: (module.materials?.length || 0) + 1,
        },
      );

      const newMaterialId = materialRes.id;
      setMaterialId(newMaterialId);

      const res = await api.test.createTest(
        module.course_id,
        module.id,
        newMaterialId,
        {
          num_questions: answersCount!,
          time_limit_seconds: time! * 60,
          status: "draft",
          title: module.title,
          pass_threshold: 100,
        },
      );

      setTestId(res.id);
      setQuestions([]);
      setMode("hand");
      setCurrentQuestionIndex(0);
      toast({ title: "Тест создан, начните добавлять вопросы" });
    } catch (error) {
      console.error("Ошибка при создании теста:", error);
      toast({
        title: "Ошибка создания теста",
        description: testErrorMessage(error),
        variant: "warning",
      });
    }
  };

  const updateCurrentQuestion = useCallback(
    (updates: Partial<Question>) => {
      setQuestions((prev) => {
        const newQuestions = [...prev];
        newQuestions[currentQuestionIndex] = {
          ...(newQuestions[currentQuestionIndex] || createEmptyQuestion()),
          ...updates,
        };
        return newQuestions;
      });
    },
    [currentQuestionIndex, createEmptyQuestion],
  );

  const handleNext = () => {
    if (currentQuestionIndex + 1 >= answersCount!) return;

    const nextIndex = currentQuestionIndex + 1;
    if (!questions[nextIndex]) {
      setQuestions((prevQuestions) => [
        ...prevQuestions,
        createEmptyQuestion(),
      ]);
    }
    setCurrentQuestionIndex(nextIndex);
  };

  const handleBack = () => {
    if (currentQuestionIndex === 0) {
      setMode("init");
      return;
    }
    setCurrentQuestionIndex((prev) => prev - 1);
  };

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      toast({ title: "Сохранение теста..." });

      if (!materialId || !testId) {
        toast({
          title: "Ошибка",
          description: "Материал не создан",
          variant: "warning",
        });
        return;
      }

      await saveQuestions(
        [module.course_id, module.id, materialId, testId],
        questions,
        (index, saved) => {
          setQuestions((prev) => prev.map((q, i) => (i === index ? saved : q)));
        },
      );

      await api.test.updateTest(
        module.course_id,
        module.id,
        materialId,
        testId!,
        { status: "published" },
      );

      toast({ title: "Тест сохранён ✅" });
      clear();
      router.push(
        formatEndpoint(Endpoint.MATERIAL, [
          module.course_id,
          module.id,
          materialId,
        ]),
      );
    } catch (error) {
      console.error("Ошибка при сохранении теста:", error);
      toast({
        title: "Ошибка сохранения теста",
        description: testErrorMessage(error),
        variant: "warning",
      });
    } finally {
      setSaving(false);
    }
  };

  if (mode === "init") {
    return (
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <Label>Установите время для прохождения теста в минутах:</Label>
          <Input
            placeholder="Время прохождения теста"
            value={time ?? ""}
            onChange={(e) => setTime(handleNumeric(e.target.value))}
          />
        </div>

        <Input
          placeholder="Введите число вопросов в тесте"
          value={answersCount ?? ""}
          onChange={(e) => setAnswersCount(handleNumeric(e.target.value))}
        />

        <Button onClick={handleAi}>Сгенерировать тест</Button>

        <Button variant="ghost" onClick={handleHand}>
          Создать тест вручную
        </Button>
      </div>
    );
  }

  return (
    <fieldset disabled={saving} className="min-w-0 flex flex-col gap-4">
      <RichEditor
        key={currentQuestionIndex}
        rows={3}
        label="Текст вопроса"
        value={currentQuestion.title}
        onChange={(title) => updateCurrentQuestion({ title })}
      />

      {currentQuestion.fields.map((field, index) => (
        <QuestionField
          key={`${currentQuestionIndex}-${index}`}
          label={`Вариант ответа ${index + 1}`}
          value={field.title}
          checked={field.isTrue}
          onChange={(title, isTrue) => {
            const newFields = [...currentQuestion.fields];
            newFields[index] = {
              ...field,
              title,
              isTrue,
            };
            updateCurrentQuestion({ fields: newFields });
          }}
        />
      ))}

      <div className="flex justify-between mt-4">
        <Button variant="ghost" onClick={handleBack}>
          Назад
        </Button>

        {currentQuestionIndex + 1 === answersCount ? (
          <Button onClick={handleSave}>Сохранить</Button>
        ) : (
          <Button onClick={handleNext}>Далее</Button>
        )}
      </div>
    </fieldset>
  );
};

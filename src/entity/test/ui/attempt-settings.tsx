"use client";
import { Select } from "@/src/shared/ui/select";
import { Input } from "@/src/shared/ui/input";
import { CheckboxField } from "@/src/shared/ui/checkbox";
import { Label } from "@/src/shared/ui/label";
import type { AttemptRules } from "@/src/shared/api/dto/attempt-rules";
import {
  localTime,
  policies,
  visibility,
} from "@/src/entity/test/models/rules";

export function AttemptSettings({
  rules,
  onChange,
  total,
  id,
  invalid,
}: {
  rules: AttemptRules;
  onChange: (rules: AttemptRules) => void;
  total: number;
  id: string;
  invalid?: string;
}) {
  const attrs = (key: string) => ({
    id: id + "-" + key,
    "aria-invalid": invalid === key,
    "aria-describedby": invalid === key ? id + "-error" : undefined,
  });
  return (
    <>
      <fieldset className="min-w-0 space-y-3 border-t border-base-border pt-4">
        <legend className="pr-3 font-semibold">Вариант и попытки</legend>
        {(["sample_size", "max_attempts"] as const).map((key) => (
          <div key={key} className="space-y-1">
            <Label htmlFor={id + "-" + key}>
              {key === "sample_size"
                ? "Вопросов в варианте"
                : "Максимум попыток"}
            </Label>
            <Input
              {...attrs(key)}
              type="number"
              min={1}
              max={key === "sample_size" ? Math.min(total, 500) : 1000}
              inputMode="numeric"
              floatingLabel={false}
              placeholder={
                key === "sample_size" ? "Все вопросы" : "Без ограничения"
              }
              value={rules[key] ?? ""}
              onChange={(e) =>
                onChange({
                  ...rules,
                  [key]: e.target.value === "" ? null : Number(e.target.value),
                })
              }
            />
          </div>
        ))}
        {(["shuffle_questions", "shuffle_options"] as const).map((key) => (
          <div
            key={key}
            className="[&>fieldset>label]:flex [&>fieldset>label]:min-h-11 [&>fieldset>label]:flex-1 [&>fieldset>label]:items-center"
          >
            <CheckboxField
              field={
                key === "shuffle_questions"
                  ? "Перемешивать вопросы"
                  : "Перемешивать варианты ответов"
              }
              checked={rules[key]}
              onChange={(e) => onChange({ ...rules, [key]: e.target.checked })}
            />
          </div>
        ))}
      </fieldset>
      <fieldset className="min-w-0 space-y-3 border-t border-base-border pt-4">
        <legend className="pr-3 font-semibold">Сроки</legend>
        <p className="text-sm text-dark-gray">
          Местное время · {Intl.DateTimeFormat().resolvedOptions().timeZone}.
          Пустая дата снимает ограничение.
        </p>
        {(["opens_at", "closes_at"] as const).map((key) => (
          <div key={key} className="space-y-1">
            <Label htmlFor={id + "-" + key}>
              {key === "opens_at" ? "Открытие" : "Закрытие"}
            </Label>
            <Input
              {...attrs(key)}
              type="datetime-local"
              value={localTime(rules[key])}
              onChange={(e) =>
                onChange({
                  ...rules,
                  [key]: e.target.value
                    ? new Date(e.target.value).toISOString()
                    : null,
                })
              }
            />
          </div>
        ))}
      </fieldset>
      <fieldset
        className="min-w-0 space-y-3 border-t border-base-border pt-4"
        onKeyDownCapture={(event) => {
          // A closed react-select otherwise consumes Escape before the dialog can handle it.
          if (
            event.key === "Escape" &&
            event.target instanceof HTMLElement &&
            event.target.getAttribute("aria-expanded") === "false"
          )
            event.stopPropagation();
        }}
      >
        <legend className="pr-3 font-semibold">Когда показывать</legend>
        {(Object.keys(policies) as (keyof typeof policies)[]).map((key) => (
          <div key={key} className="space-y-1">
            <Label htmlFor={id + "-" + key}>{policies[key]}</Label>
            <Select
              inputId={id + "-" + key}
              instanceId={id + "-" + key}
              isSearchable={false}
              blurInputOnSelect={false}
              menuPlacement="auto"
              menuPosition="fixed"
              minMenuHeight={192}
              maxMenuHeight={192}
              styles={{
                control: (base) => ({ ...base, minHeight: 48 }),
                option: (base) => ({
                  ...base,
                  minHeight: 44,
                  display: "flex",
                  alignItems: "center",
                }),
              }}
              screenReaderStatus={({ count }) => "Вариантов — " + count}
              ariaLiveMessages={{
                guidance: ({ context }) =>
                  context === "menu"
                    ? "Выберите стрелками, подтвердите клавишей Enter или закройте список клавишей Escape."
                    : "Нажмите стрелку вниз, чтобы открыть список.",
                onChange: ({ label, labels }) =>
                  "Выбрано — " + (label || labels.join(", ")),
                onFocus: ({ label, isSelected }) =>
                  label + (isSelected ? ", выбран" : ""),
                onFilter: ({ resultsMessage }) => resultsMessage,
              }}
              value={{ value: rules[key], label: visibility[rules[key]] }}
              options={Object.entries(visibility)
                .filter(
                  ([value]) =>
                    value !==
                    (key === "correct_answers" ? "immediate" : "feedback_only"),
                )
                .map(([value, label]) => ({ value, label }))}
              onChange={(option) => {
                if (option) onChange({ ...rules, [key]: option.value });
              }}
            />
          </div>
        ))}
      </fieldset>
    </>
  );
}

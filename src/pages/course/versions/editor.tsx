import { useLayoutEffect } from "react";
import { Disclosure } from "@/src/shared/ui/disclosure";
import { SectionLink } from "./section-link";
import { Plus } from "lucide-react";
import { Input } from "@/src/shared/ui/input";
import { TextArea } from "@/src/shared/ui/textarea";
import { Typography } from "@/src/shared/ui/typography";
import { Button } from "@/src/shared/ui/button";
import {
  action,
  nextPosition,
  titleSchema,
  panel,
  type EditTarget,
  type Content,
  type Module,
  type Material,
} from "./model";

export function Preview({ content }: { content: Content }) {
  return (
    <div className="min-w-0 space-y-2 whitespace-pre-wrap [overflow-wrap:anywhere]">
      <h3 className="font-semibold">{content.title}</h3>
      <p>{content.description}</p>
      {content.modules.map((m) => (
        <div key={m.position}>
          <strong>{m.title}</strong>
          {m.materials.map((a) => (
            <div key={a.position}>
              <p>{a.title}</p>
              <p>{a.text_content || a.transcript}</p>
              {a.homework?.map((h, index) => (
                <p key={index}>Задание · {h.description}</p>
              ))}
              <Tests material={a} />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
export function Tests({
  archived = false,
  material,
  review,
}: {
  archived?: boolean;
  material: Material;
  review?: (index: number) => void;
}) {
  return material.tests?.map((test, i) => (
    <Disclosure
      searchable
      key={i}
      label={
        <>
          {test.title} ·{" "}
          {test.status === "draft"
            ? "Черновик теста"
            : archived
              ? "Опубликован"
              : "Готов к публикации"}
        </>
      }
    >
      <ol className="list-decimal pl-5">
        {test.questions.map((q, j) => (
          <li key={j}>
            {q.text}
            {q.options.map((o, k) => (
              <p key={k}>
                {o.is_correct ? "✓ " : "– "}
                {o.content}
              </p>
            ))}
          </li>
        ))}
      </ol>
      {review && test.status === "draft" && (
        <Button
          className={action}
          variant="secondary"
          onClick={() => review(i)}
        >
          Тест проверен
        </Button>
      )}
    </Disclosure>
  ));
}
function titleField(unit?: number, item?: number) {
  if (item !== undefined)
    return {
      target: { unit, item },
      id: "material-title-" + unit + "-" + item,
      label: "Материал " + unit + "." + item,
      error: "Введите название материала.",
    };
  if (unit !== undefined)
    return {
      target: { unit },
      id: "module-title-" + unit,
      label: "Модуль " + unit,
      error: "Введите название модуля.",
    };
  return {
    target: {},
    id: "course-title",
    label: "Название курса",
    error: "Введите название курса.",
  };
}

export function firstMissingTitle(content: Content) {
  if (!titleSchema.safeParse(content.title).success) return titleField();
  for (const unit of content.modules) {
    if (!titleSchema.safeParse(unit.title).success)
      return titleField(unit.position);
    const item = unit.materials.find(
      (m) => !titleSchema.safeParse(m.title).success,
    );
    if (item) return titleField(unit.position, item.position);
  }
}

function focusTitle(id: string) {
  const field = document.getElementById(id);
  field?.focus({ preventScroll: true });
  field?.scrollIntoView({ block: "center" });
}

function TitleInput({
  field,
  value,
  change,
}: {
  field: ReturnType<typeof titleField>;
  value: string;
  change: (title: string) => void;
}) {
  const invalid = !titleSchema.safeParse(value).success;
  const errorId = field.id + "-error";
  return (
    <div className="grid gap-2">
      <Input
        id={field.id}
        label={field.label}
        required
        maxLength={255}
        value={value}
        onChange={(e) => change(e.target.value)}
        isValid={!invalid}
        aria-describedby={invalid ? errorId : undefined}
      />
      {invalid && (
        <p id={errorId} className="text-base text-red">
          {field.error}
        </p>
      )}
    </div>
  );
}

export function Editor({
  original,
  target,
  select,
  content,
  change,
  generate,
  locked,
  conflict = false,
  revision,
}: {
  original: Content;
  target: EditTarget;
  select: (target: EditTarget) => void;
  content: Content;
  change: (content: Content) => void;
  generate: (m: number, a: number) => void;
  locked: boolean;
  revision?: number;
  conflict?: boolean;
}) {
  useLayoutEffect(() => {
    focusTitle(titleField(target.unit, target.item).id);
  }, [target]);
  const moduleIndex = content.modules.findIndex(
    (unit) => unit.position === target.unit,
  );
  const unit = content.modules[moduleIndex];
  const materialIndex =
    unit?.materials.findIndex((item) => item.position === target.item) ?? -1;
  const material = unit?.materials[materialIndex];
  const originalModule = original.modules.find(
    (unit) => unit.position === target.unit,
  );
  const initial = originalModule?.materials.find(
    (item) => item.position === target.item,
  );
  function update(module: Module) {
    change({
      ...content,
      modules: content.modules.map((unit, index) =>
        index === moduleIndex ? module : unit,
      ),
    });
  }
  function patch(values: Partial<Material>) {
    const updated = { ...material, ...values };

    if (values.text_content === "" && initial && !initial.text_content) {
      if (initial.text_content === undefined) delete updated.text_content;
      else updated.text_content = initial.text_content;
    }
    update({
      ...unit,
      materials: unit.materials.map((v, k) =>
        k === materialIndex ? updated : v,
      ),
    });
  }
  const source = material?.text_content || material?.transcript;
  return (
    <>
      <div className={panel}>
        {revision && (
          <Typography.Subtitle component="h2">
            Черновик · ревизия {revision}
          </Typography.Subtitle>
        )}
        {!target.unit && (
          <>
            <TitleInput
              field={titleField()}
              value={content.title}
              change={(title) => change({ ...content, title })}
            />
            <TextArea
              label="Описание"
              rows={2}
              value={content.description ?? ""}
              onChange={(e) => {
                const next: Content = {
                  ...content,
                  description: e.target.value,
                };
                if (!e.target.value && !original.description) {
                  if (original.description === undefined)
                    delete next.description;
                  else next.description = original.description;
                }
                change(next);
              }}
            />
          </>
        )}
      </div>
      {unit && (
        <section className={panel} key={unit.position}>
          {!target.item && (
            <TitleInput
              field={titleField(unit.position)}
              value={unit.title}
              change={(title) => update({ ...unit, title })}
            />
          )}
          {material && (
            <div
              key={material.position}
              className="space-y-3 border-t border-base-border pt-4"
            >
              <TitleInput
                field={titleField(unit.position, material.position)}
                value={material.title}
                change={(title) => patch({ title })}
              />
              {material.type === "text" && (
                <TextArea
                  label="Текст материала"
                  rows={4}
                  value={material.text_content ?? ""}
                  onChange={(e) => patch({ text_content: e.target.value })}
                />
              )}
              {!initial && (
                <Button
                  variant="secondary"
                  className={action}
                  onClick={() => {
                    select({ unit: unit.position });
                    update({
                      ...unit,
                      materials: unit.materials.filter(
                        (_, k) => k !== materialIndex,
                      ),
                    });
                  }}
                >
                  Убрать материал
                </Button>
              )}
              <Tests
                material={material}
                review={(index) =>
                  patch({
                    tests: material.tests?.map((test, k) =>
                      k === index ? { ...test, status: "published" } : test,
                    ),
                  })
                }
              />
              <div className="text-base text-dark-gray">
                {!source?.trim() ? (
                  "Для теста нужен текст или расшифровка."
                ) : locked ? (
                  <>
                    <p>
                      {conflict
                        ? "Для генерации теста разрешите конфликт ревизий."
                        : "Для генерации теста сначала сохраните черновик."}
                    </p>
                    <SectionLink target={conflict ? "conflict" : "save"}>
                      {conflict ? "К сравнению" : "К сохранению"}
                    </SectionLink>
                  </>
                ) : (
                  "ИИ создаст черновик теста из 5 вопросов."
                )}
              </div>
              <Button
                className={action}
                variant="secondary"
                disabled={locked || !source?.trim()}
                onClick={() => generate(unit.position, material.position)}
              >
                Сгенерировать тест
              </Button>
            </div>
          )}
          {!target.item && (
            <Button
              className={action}
              disabled={unit.materials.length >= 500}
              variant="muted"
              onClick={() => {
                const position = nextPosition(unit.materials);
                select({ unit: unit.position, item: position });
                update({
                  ...unit,
                  materials: [
                    ...unit.materials,
                    {
                      type: "text",
                      title: "",
                      position,
                      text_content: "",
                    },
                  ],
                });
              }}
            >
              <Plus size={18} aria-hidden />
              Добавить материал
            </Button>
          )}
          {!target.item && !originalModule && (
            <Button
              variant="secondary"
              className={action}
              onClick={() => {
                select({});
                change({
                  ...content,
                  modules: content.modules.filter((_, k) => k !== moduleIndex),
                });
              }}
            >
              Убрать модуль
            </Button>
          )}
        </section>
      )}
      {locked && !target.item && (
        <SectionLink target={conflict ? "conflict" : "save"}>
          {conflict ? "К сравнению" : "К сохранению"}
        </SectionLink>
      )}
      {!target.unit && (
        <Button
          disabled={content.modules.length >= 100}
          variant="secondary"
          className={action}
          onClick={() => {
            const position = nextPosition(content.modules);
            select({ unit: position });
            change({
              ...content,
              modules: [
                ...content.modules,
                {
                  title: "",
                  position,
                  materials: [],
                },
              ],
            });
          }}
        >
          <Plus size={18} aria-hidden />
          Добавить модуль
        </Button>
      )}
    </>
  );
}

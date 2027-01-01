import { Disclosure } from "@/src/shared/ui/disclosure";
import { useLayoutEffect, useRef } from "react";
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
      id: "material-title-" + unit + "-" + item,
      label: "Материал " + unit + "." + item,
      error: "Введите название материала.",
    };
  if (unit !== undefined)
    return {
      id: "module-title-" + unit,
      label: "Модуль " + unit,
      error: "Введите название модуля.",
    };
  return {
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

export function focusTitle(id: string) {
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
  content,
  change,
  generate,
  locked,
  conflict = false,
  revision,
}: {
  original: Content;
  content: Content;
  change: (content: Content) => void;
  generate: (m: number, a: number) => void;
  locked: boolean;
  revision?: number;
  conflict?: boolean;
}) {
  const addedTitle = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (addedTitle.current) focusTitle(addedTitle.current);
    addedTitle.current = null;
  }, [content]);
  function update(index: number, module: Module) {
    change({
      ...content,
      modules: content.modules.map((m, i) => (i === index ? module : m)),
    });
  }
  return (
    <>
      <div className={panel}>
        {revision && (
          <Typography.Subtitle component="h2">
            Черновик · ревизия {revision}
          </Typography.Subtitle>
        )}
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
            const next: Content = { ...content, description: e.target.value };
            if (!e.target.value && !original.description) {
              if (original.description === undefined) delete next.description;
              else next.description = original.description;
            }
            change(next);
          }}
        />
      </div>
      {content.modules.map((m, i) => (
        <section className={panel} key={m.position}>
          <TitleInput
            field={titleField(m.position)}
            value={m.title}
            change={(title) => update(i, { ...m, title })}
          />
          {m.materials.map((a, j) => {
            function patch(values: Partial<Material>) {
              const updated = { ...a, ...values };
              const initial = original.modules[i]?.materials[j];
              if (
                values.text_content === "" &&
                initial &&
                !initial.text_content
              ) {
                if (initial.text_content === undefined)
                  delete updated.text_content;
                else updated.text_content = initial.text_content;
              }
              update(i, {
                ...m,
                materials: m.materials.map((v, k) => (k === j ? updated : v)),
              });
            }
            const source = a.text_content || a.transcript;
            return (
              <div
                key={a.position}
                className="space-y-3 border-t border-base-border pt-4"
              >
                <TitleInput
                  field={titleField(m.position, a.position)}
                  value={a.title}
                  change={(title) => patch({ title })}
                />
                {a.type === "text" && (
                  <TextArea
                    label="Текст материала"
                    rows={4}
                    value={a.text_content ?? ""}
                    onChange={(e) => patch({ text_content: e.target.value })}
                  />
                )}
                {!original.modules[i]?.materials[j] && (
                  <Button
                    variant="secondary"
                    className={action}
                    onClick={() =>
                      update(i, {
                        ...m,
                        materials: m.materials.filter((_, k) => k !== j),
                      })
                    }
                  >
                    Убрать материал
                  </Button>
                )}
                <Tests
                  material={a}
                  review={(index) =>
                    patch({
                      tests: a.tests?.map((test, k) =>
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
                  onClick={() => generate(m.position, a.position)}
                >
                  Сгенерировать тест
                </Button>
              </div>
            );
          })}
          <Button
            className={action}
            disabled={m.materials.length >= 500}
            variant="muted"
            onClick={() => {
              const position = nextPosition(m.materials);
              addedTitle.current = titleField(m.position, position).id;
              update(i, {
                ...m,
                materials: [
                  ...m.materials,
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
          {!original.modules[i] && (
            <Button
              variant="secondary"
              className={action}
              onClick={() =>
                change({
                  ...content,
                  modules: content.modules.filter((_, k) => k !== i),
                })
              }
            >
              Убрать модуль
            </Button>
          )}
        </section>
      ))}
      <Button
        disabled={content.modules.length >= 100}
        variant="secondary"
        className={action}
        onClick={() => {
          const position = nextPosition(content.modules);
          addedTitle.current = titleField(position).id;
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
    </>
  );
}

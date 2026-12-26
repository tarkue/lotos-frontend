import { SectionLink } from "./section-link";
import { Plus } from "lucide-react";
import { Input } from "@/src/shared/ui/input";
import { TextArea } from "@/src/shared/ui/textarea";
import { Typography } from "@/src/shared/ui/typography";
import { Button } from "@/src/shared/ui/button";
import {
  action,
  nextPosition,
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
function Tests({
  material,
  review,
}: {
  material: Material;
  review?: (index: number) => void;
}) {
  return material.tests?.map((test, i) => (
    <details key={i}>
      <summary className="min-h-11 cursor-pointer py-3 font-semibold hover:underline focus-visible:outline-primary-hover">
        {test.title} ·{" "}
        {test.status === "draft" ? "Черновик теста" : "Готов к публикации"}
      </summary>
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
    </details>
  ));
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
        <Input
          label="Название курса"
          required
          maxLength={255}
          value={content.title}
          onChange={(e) => change({ ...content, title: e.target.value })}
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
          <Input
            label={`Модуль ${m.position}`}
            required
            maxLength={255}
            value={m.title}
            onChange={(e) => update(i, { ...m, title: e.target.value })}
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
                <Input
                  label={`Материал ${m.position}.${a.position}`}
                  required
                  maxLength={255}
                  value={a.title}
                  onChange={(e) => patch({ title: e.target.value })}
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
                <div className="text-sm text-dark-gray">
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
            onClick={() =>
              update(i, {
                ...m,
                materials: [
                  ...m.materials,
                  {
                    type: "text",
                    title: "",
                    position: nextPosition(m.materials),
                    text_content: "",
                  },
                ],
              })
            }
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
        onClick={() =>
          change({
            ...content,
            modules: [
              ...content.modules,
              {
                title: "",
                position: nextPosition(content.modules),
                materials: [],
              },
            ],
          })
        }
      >
        <Plus size={18} aria-hidden />
        Добавить модуль
      </Button>
    </>
  );
}

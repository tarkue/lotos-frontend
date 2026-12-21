import { Button } from "@/src/shared/ui/button";
import {
  action,
  field,
  nextPosition,
  panel,
  type Content,
  type Module,
  type Material,
} from "./model";

export function Preview({ content }: { content: Content }) {
  return (
    <div className="space-y-2 whitespace-pre-wrap">
      <h3 className="font-semibold">{content.title}</h3>
      <p>{content.description}</p>
      {content.modules.map((m) => (
        <div key={m.position}>
          <strong>{m.title}</strong>
          {m.materials.map((a) => (
            <div key={a.position}>
              <p>{a.title}</p>
              <p>{a.text_content || a.transcript}</p>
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
      <summary className="cursor-pointer py-3 hover:underline">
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
}: {
  original: Content;
  content: Content;
  change: (content: Content) => void;
  generate: (m: number, a: number) => void;
  locked: boolean;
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
        <label className="block">
          Название курса
          <input
            required
            maxLength={255}
            className={field}
            value={content.title}
            onChange={(e) => change({ ...content, title: e.target.value })}
          />
        </label>
        <label className="block">
          Описание
          <textarea
            rows={3}
            className={field}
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
        </label>
      </div>
      {content.modules.map((m, i) => (
        <section className={panel} key={m.position}>
          <label className="block">
            Модуль {m.position}
            <input
              required
              maxLength={255}
              className={field}
              value={m.title}
              onChange={(e) => update(i, { ...m, title: e.target.value })}
            />
          </label>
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
                <label className="block">
                  Материал {m.position}.{a.position}
                  <input
                    required
                    maxLength={255}
                    className={field}
                    value={a.title}
                    onChange={(e) => patch({ title: e.target.value })}
                  />
                </label>
                {a.type === "text" && (
                  <label className="block">
                    Текст материала
                    <textarea
                      className={field}
                      rows={4}
                      value={a.text_content ?? ""}
                      onChange={(e) => patch({ text_content: e.target.value })}
                    />
                  </label>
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
                <p className="text-sm text-dark-gray">
                  {!source?.trim()
                    ? "Для теста нужен текст или расшифровка."
                    : locked
                      ? "Сначала сохраните актуальный черновик."
                      : "ИИ создаст черновик теста из 5 вопросов."}
                </p>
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
        Добавить модуль
      </Button>
    </>
  );
}

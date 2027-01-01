import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import {
  Editor,
  Preview,
  DraftForm,
  Changes,
  Alert,
  History,
  ReleaseDialog,
  type Content,
  type Version,
} from "@/src/pages/course/versions";
import { Button } from "@/src/shared/ui/button";
import { Container } from "@/src/shared/ui/container";
import { Typography } from "@/src/shared/ui/typography";
import { expect, userEvent, within } from "storybook/test";
const content: Content = {
  title: "История архитектуры",
  description: "От античности до модернизма",
  modules: [
    {
      title: "Античность",
      position: 2,
      materials: [
        {
          title: "Греческий храм",
          position: 3,
          type: "text",
          text_content:
            "Дорический, ионический и коринфский ордера отличаются формой колонн и капителей.",
        },
      ],
    },
  ],
};
const meta = {
  id: "course-versions",
  title: "Паттерны/Версии курса",
  render: function Interactive(args) {
    const [target, select] = useState(args.target);
    const [value, setValue] = useState(args.content);
    return (
      <Editor
        {...args}
        target={target}
        select={select}
        content={value}
        change={setValue}
        locked={args.locked || value !== args.content}
      />
    );
  },
  component: Editor,
  args: {
    revision: 4,
    target: {},
    select: () => {},
    original: content,
    content,
    change: () => {},
    generate: () => {},
    locked: false,
  },
  decorators: [
    (Story) => (
      <Container className="flex-col gap-4 bg-base-gray py-4">
        <Story />
      </Container>
    ),
  ],
} satisfies Meta<typeof Editor>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Draft: Story = {};
export const Unsaved: Story = { args: { locked: true } };
export const MaterialTitle: Story = {
  args: { target: { unit: 2 } },
  name: "Новое название и ошибка ввода",
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole("button", { name: "Добавить материал" }),
    );
    const title = canvas.getByLabelText("Материал 2.4");
    await expect(title).toHaveFocus();
    await expect(title).toHaveAccessibleDescription(
      "Введите название материала.",
    );
    await userEvent.type(title, "Акрополь");
    await expect(title).not.toHaveAttribute("aria-invalid", "true");
    await userEvent.tab();
    await expect(
      canvas.getAllByLabelText("Текст материала").at(-1),
    ).toHaveFocus();
    await userEvent.clear(title);
    await expect(title).toHaveAttribute("aria-invalid", "true");
  },
};
export const Published: Story = { render: () => <Preview content={content} /> };

export const Review: Story = {
  args: {
    target: { unit: 2, item: 3 },
    content: {
      ...content,
      modules: [
        {
          ...content.modules[0],
          materials: [
            {
              ...content.modules[0].materials[0],
              tests: [
                {
                  title: "Ордер",
                  status: "draft",
                  questions: [
                    {
                      text: "Какой ордер отличается волютами?",
                      options: [
                        { content: "Ионический", is_correct: true },
                        { content: "Дорический", is_correct: false },
                      ],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    },
  },
};

const edition: Version = {
  id: 15,
  number: 2,
  message: "Добавлен раздел об античности",
  created_at: "2026-12-17T10:00:00Z",
  restored_from: null,
};
const previous = {
  ...content,
  title: "Архитектура античности",
  description: "Храмы и площади",
};
const unavailable = "Сервис временно недоступен. Попробуйте позже.";

export const HistoryAndComparison: Story = {
  name: "История и сравнение",
  render: function CompareVersions() {
    const [selected, select] = useState<Version>();
    return (
      <>
        <div className="grid items-start gap-4 sm-2:grid-cols-[1fr_320px]">
          <div className="space-y-4 rounded-2xl bg-base p-4">
            <Typography.Title>Черновик</Typography.Title>
            {selected?.id === 15 ? (
              <Changes local={content} other={previous} otherName="Версия 2" />
            ) : (
              <Preview content={content} />
            )}
            {selected?.id === 14 && (
              <Alert>
                Не удалось открыть версию 1. Сервис временно недоступен.
                Попробуйте позже.
              </Alert>
            )}
          </div>
          <History
            versions={[
              edition,
              { ...edition, id: 14, number: 1, message: "Задание Lumi" },
            ]}
            compare={select}
            selected={selected?.id}
            retry={() => {}}
          />
        </div>
      </>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole("button", { name: "Сравнить версию 1" }),
    );
    await expect(canvas.getByRole("alert")).toHaveTextContent(
      "Не удалось открыть версию 1",
    );
    await userEvent.click(
      canvas.getByRole("button", { name: "Сравнить версию 2" }),
    );
    await expect(canvas.getByText("Название курса")).toBeVisible();
  },
};

export const NoPublications: Story = {
  name: "Пока нет публикаций",
  render: () => <History versions={[]} retry={() => {}} compare={() => {}} />,
};
export const LoadingHistory: Story = {
  name: "Загрузка истории",
  render: () => <History retry={() => {}} compare={() => {}} />,
};
export const FailedHistory: Story = {
  name: "Повтор чтения",
  render: function Retry() {
    const [error, setError] = useState<string | undefined>(unavailable);
    return (
      <History
        error={error}
        versions={[edition]}
        retry={() => setError(undefined)}
        compare={() => {}}
      />
    );
  },
};
export const RevisionConflict: Story = {
  name: "Конфликт ревизий",
  render: function Conflict(args) {
    const [value, setValue] = useState(content);
    return (
      <>
        <div id="conflict" className="space-y-4 rounded-2xl bg-base p-4">
          <Typography.Title>Ревизия изменилась</Typography.Title>
          <Changes
            local={value}
            other={previous}
            conflict
            localName="Мои правки"
            otherName="На сервере · ревизия 5"
          />
        </div>
        <Editor {...args} content={value} change={setValue} conflict locked />
      </>
    );
  },
};

function Confirmation({ publish = false }: { publish?: boolean }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  return (
    <>
      <Button
        onClick={() => {
          setError("");
          setOpen(true);
        }}
      >
        {publish ? "Опубликовать" : "Восстановить версию 2"}
      </Button>
      {open && (
        <ReleaseDialog
          confirm={publish ? "publish" : edition}
          revision={4}
          busy={false}
          cancel={() => setOpen(false)}
          release={() => setError(unavailable)}
          error={error}
        />
      )}
    </>
  );
}
export const Publish: Story = {
  name: "Подтверждение публикации",
  render: () => <Confirmation publish />,
};
export const RestoreFailure: Story = {
  name: "Ошибка восстановления",
  render: () => <Confirmation />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole("button", { name: "Восстановить версию 2" }),
    );
    const comment = canvas.getByLabelText("Комментарий");
    await userEvent.type(comment, "Вторая группа");
    await userEvent.click(
      canvas.getByRole("button", { name: "Восстановить и опубликовать" }),
    );
    await expect(canvas.getByRole("alert")).toHaveFocus();
    await expect(comment).toHaveValue("Вторая группа");
  },
};

export const NewCourse: Story = {
  name: "Создание и повтор после ошибки",
  render: function NewCourseForm() {
    const [title, setTitle] = useState("");
    const [error, setError] = useState<string>();
    function change(value: string) {
      setTitle(value);
      setError(undefined);
    }
    return (
      <DraftForm
        title={title}
        change={change}
        busy={false}
        create={() => setError(unavailable)}
        cancel={() => change("")}
        error={error}
      />
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const title = canvas.getByLabelText("Название курса");
    await userEvent.type(title, "Теория графов");
    await userEvent.click(
      canvas.getByRole("button", { name: "Создать черновик" }),
    );
    await expect(canvas.getByRole("alert")).toHaveTextContent(unavailable);
    await expect(title).toHaveValue("Теория графов");
  },
};

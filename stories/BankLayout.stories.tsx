import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { spyOn, userEvent, within, expect } from "storybook/test";
import { api } from "@/src/shared/api";
import { BankForm } from "@/src/pages/bank";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { Button } from "@/src/shared/ui/button";
import { Container } from "@/src/shared/ui/container";
import { Editor, Question, DraftFields } from "@/src/pages/bank";

const topics = [
  "Гольфстрим",
  "Куросио",
  "Перуанское течение",
  "Бенгельское течение",
  "Северное Пассатное течение",
  "Лабрадорское течение",
];
const rows = Array.from({ length: 24 }, (_, i) => ({
  id: i + 1,
  text: [
    "Какое влияние на климат ближайшего побережья оказывает течение «" +
      topics[i % 6] +
      "»?",
    "К какому океаническому бассейну относится течение «" +
      topics[i % 6] +
      "»?",
    "Какие процессы определяют скорость и направление движения воды в течении «" +
      topics[i % 6] +
      "»?",
    "Определите по карте температуру воды относительно окружающих водных масс для течения «" +
      topics[i % 6] +
      "».",
  ][Math.floor(i / 6)],
  type: "single" as const,
  difficulty: "medium" as const,
  category: i % 2 ? "Гидросфера" : "Физическая география материков и океанов",
  generated_by_nn: false,
  options: [
    { content: "Первый вариант", is_correct: true },
    { content: "Второй вариант", is_correct: false },
  ],
}));
function Layout({ mode }: { mode: "rows" | "generate" | "build" }) {
  const [picked, setPicked] = useState([1, 3]);
  const [editing, setEditing] = useState<number>();
  if (mode !== "rows")
    return (
      <form className="mx-auto grid max-w-xl gap-4 rounded-2xl bg-white p-5 text-black">
        <DraftFields
          disabled={false}
          onEdit={() => {}}
          build={mode === "build"}
          selected={rows.filter((item) => picked.includes(item.id))}
        />
      </form>
    );
  return (
    <Container className="flex-col gap-4 py-6 text-black">
      <h1 className="text-3xl font-semibold">Банк вопросов</h1>
      <p role="status">Выбрано · {picked.length}</p>
      <section className="divide-y divide-base-border rounded-2xl">
        {rows.map((item) => {
          const checked = picked.includes(item.id);
          return editing === item.id ? (
            <div key={item.id} className="grid gap-4 bg-white p-4">
              <Editor item={item} disabled={false} onEdit={() => {}} />
              <Button variant="secondary" onClick={() => setEditing(undefined)}>
                Отмена
              </Button>
            </div>
          ) : (
            <Question
              key={item.id}
              item={item}
              checked={checked}
              toggle={() =>
                setPicked(
                  checked
                    ? picked.filter((id) => id !== item.id)
                    : [...picked, item.id],
                )
              }
              edit={() => setEditing(item.id)}
            />
          );
        })}
      </section>
    </Container>
  );
}
export default {
  title: "Паттерны/Банк вопросов/Рабочая область",
  component: Layout,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Layout>;
type Story = StoryObj<typeof Layout>;
export const Rows: Story = {
  name: "Строки и встроенный редактор для демонстрации",
  args: { mode: "rows" },
};
export const Generation: Story = { args: { mode: "generate" } };
export const Build: Story = { args: { mode: "build" } };

function AssemblyDemo() {
  const [client] = useState(() => new QueryClient());
  const [open, setOpen] = useState(false);
  const [message, setMessage] = useState("");
  return (
    <QueryClientProvider client={client}>
      <Button onClick={() => setOpen(true)}>Собрать тест</Button>
      {message && <p role="status">{message}</p>}
      {open && (
        <BankForm
          mode="build"
          selected={rows.slice(0, 2)}
          close={(result) => {
            setOpen(false);
            setMessage(result?.message ?? "");
          }}
        />
      )}
    </QueryClientProvider>
  );
}
export const AssemblyConflict: Story = {
  args: { mode: "build" },
  render: () => <AssemblyDemo />,
  beforeEach: () => {
    let revision = 7;
    const mock = spyOn(api, "request").mockImplementation(
      async ({ method }) => {
        if (method === "POST" && revision === 7) {
          revision++;
          throw { isAxiosError: true, response: { status: 409 } };
        }
        if (method === "POST") revision++;
        return {
          revision,
          content: {
            modules: [
              {
                title: "Основы географии",
                position: 2,
                materials: [{ title: "Океаны Земли", position: 3 }],
              },
            ],
          },
        };
      },
    );
    return () => mock.mockRestore();
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const trigger = canvas.getByRole("button", { name: "Собрать тест" });
    await userEvent.click(trigger);
    await canvas.findByRole("dialog");
    await userEvent.click(canvas.getByRole("button", { name: "Отмена" }));
    await expect(trigger).toHaveFocus();
    await userEvent.click(trigger);
    const form = within(await canvas.findByRole("dialog"));
    await userEvent.type(
      await form.findByLabelText(/Название теста/),
      "Океаны",
    );
    await userEvent.click(await form.findByLabelText(/Материал черновика/));
    await userEvent.click(await form.findByRole("option", { name: /Океаны Земли/ }));
    await userEvent.click(
      form.getByRole("button", { name: "Добавить в черновик" }),
    );
    await expect(await form.findByRole("alert")).toHaveFocus();
  },
};

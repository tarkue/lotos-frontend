import type { Meta, StoryObj } from "@storybook/nextjs-vite";

const meta = { title: "Основы/Цвета" } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const tokens = [
  ["Холст", "base-gray", "#F0F2F5"],
  ["Поверхность", "base", "#FFFFFF"],
  ["Подложка", "base-raised", "#F7F7F7"],
  ["Граница", "base-border", "#D1D1D1"],
  ["Текст", "black", "#2A2A2A"],
  ["Вспомогательный текст", "dark-gray", "#5C5C5C"],
  ["Основное действие", "primary", "#2563EB"],
  ["Фокус", "primary-hover", "#1D4ED8"],
  ["Нажатие", "primary-pressed", "#1E4391"],
  ["Информация", "primary-subtitle", "#EFF6FF"],
  ["Успех", "status-success", "#DCFCE7"],
  ["Предупреждение", "status-warning", "#FEF3C7"],
  ["Ошибка", "status-error", "#FEE2E2"],
];

export const Palette: Story = {
  name: "Палитра",
  render: () => (
    <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {tokens.map(([name, token, hex]) => (
        <li
          key={token}
          className="overflow-hidden rounded-xl border border-base-border bg-white"
        >
          <div
            aria-hidden
            className="h-16 border-b border-base-border"
            style={{ background: `var(--color-${token})` }}
          />
          <div className="grid gap-1 p-3">
            <strong>{name}</strong>
            <code className="text-sm text-dark-gray">{hex}</code>
          </div>
        </li>
      ))}
    </ul>
  ),
};

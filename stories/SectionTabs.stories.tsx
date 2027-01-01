import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { SectionTabs } from "@/src/shared/ui/section-tabs";

const meta = {
  title: "Компоненты/Вкладки разделов",
  component: SectionTabs,
} satisfies Meta;

export default meta;

type ExampleProps = Omit<React.ComponentProps<typeof SectionTabs>, "onSelect">;

function Example({ sections, label, active }: ExampleProps) {
  const [selected, setSelected] = useState(active);
  return (
    <SectionTabs
      sections={sections}
      label={label}
      active={selected}
      onSelect={setSelected}
    />
  );
}

export const Examples: StoryObj = {
  name: "Журнал и банк вопросов",
  render: () => (
    <div className="grid gap-4 bg-base-gray p-4">
      <Example
        label="Разделы журнала"
        sections={{ sessions: "Занятия", grades: "Оценки", history: "История" }}
        active="sessions"
      />
      <Example
        label="Разделы банка вопросов"
        sections={{ questions: "Вопросы", analytics: "Аналитика" }}
        active="questions"
      />
    </div>
  ),
};

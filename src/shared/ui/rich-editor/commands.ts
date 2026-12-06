export type Format = {
  label: string;
  before: string;
  sample: string;
  after?: string;
  headingLevel?: 1 | 2 | 3;
};

export const textBlockFormats: Format[] = [
  { label: "Заголовок 1", before: "# ", sample: "Заголовок", headingLevel: 1 },
  { label: "Заголовок 2", before: "## ", sample: "Заголовок", headingLevel: 2 },
  {
    label: "Заголовок 3",
    before: "### ",
    sample: "Заголовок",
    headingLevel: 3,
  },
  { label: "Маркированный список", before: "- ", sample: "Пункт" },
  { label: "Нумерованный список", before: "1. ", sample: "Пункт" },
  { label: "Список задач", before: "- [ ] ", sample: "Задача" },
  { label: "Цитата", before: "> ", sample: "Цитата" },
];

export const blocks: Format[] = [
  ...textBlockFormats,
  {
    label: "Таблица",
    before: "| ",
    sample: "Понятие",
    after: " | Значение |\n| --- | --- |\n| A | B |",
  },
  {
    label: "Код с языком",
    before: "```python\n",
    sample: "print(42)",
    after: "\n```",
  },
  {
    label: "Формула отдельным блоком",
    before: "$$\n",
    sample: "\\frac{a}{b}",
    after: "\n$$",
  },
];

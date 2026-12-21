import type { Assignment } from "@/src/shared/api/controllers/document-requests.controller";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { AssignedDocuments } from "@/src/widgets/document-requests/student";
import { GroupPicker } from "@/src/widgets/document-requests/publish";

function Groups() {
  const [selected, setSelected] = useState<string[]>(["РИ-32"]);
  return (
    <GroupPicker
      groups={[
        "РИ-32",
        "РИ-33, вечерняя",
        "Программная инженерия — выпускной курс",
      ]}
      value={selected}
      onChange={setSelected}
    />
  );
}
const assignment: Assignment = {
  id: 1,
  title: "Согласие на практику",
  description: "Скачайте и подпишите шаблон, затем отправьте PDF.",
  submitted_at: null,
};
function Documents({ scenario }: { scenario: "inbox" | "empty" | "groups" }) {
  const { client, documents } = useMemo(() => {
    const items =
      scenario === "empty"
        ? []
        : [
            assignment,
            {
              ...assignment,
              id: 2,
              title: "Заявление на стипендию",
              submitted_at: "2026-12-15T11:30:00Z",
            },
          ];
    return {
      client: new QueryClient(),
      documents: {
        mine: async () => ({ items: [...items], total: items.length }),
        template: async () => {
          const response = await fetch("/fixtures/document.pdf");
          if (!response.ok) throw new Error("PDF");
          return response.blob();
        },
        submit: async (id: number) => {
          const index = items.findIndex((item) => item.id === id);
          items[index] = {
            ...items[index],
            submitted_at: new Date().toISOString(),
          };
        },
      },
    };
  }, [scenario]);
  return (
    <QueryClientProvider client={client}>
      <div className="max-w-3xl mx-auto">
        {scenario === "groups" ? (
          <Groups />
        ) : (
          <AssignedDocuments key={scenario} documents={documents} userId={1} />
        )}
      </div>
    </QueryClientProvider>
  );
}
export default {
  title: "Паттерны/Документы",
  component: Documents,
  id: "documents",
} satisfies Meta<typeof Documents>;
type Story = StoryObj<typeof Documents>;
export const Inbox: Story = { args: { scenario: "inbox" } };
export const Empty: Story = { args: { scenario: "empty" } };
export const GroupsSelection: Story = { args: { scenario: "groups" } };

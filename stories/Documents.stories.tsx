import {
  AdminDocuments,
  AssignedDocuments,
  Publish,
  GroupPicker,
} from "@/src/widgets/document-requests";
import {
  DOCUMENT_PAGE_SIZE,
  type DocumentRequest,
  type Assignment,
} from "@/src/shared/api/documents";
import { ProfileTab } from "@/src/pages/profile/tabs";
import { Typography } from "@/src/shared/ui/typography";
import {
  SidebarNavigation,
  SidebarProvider,
  SidebarPortal,
} from "@/src/shared/ui/sidebar";
import { Container } from "@/src/shared/ui/container";
import { ModalProvider } from "@/src/shared/ui/modal";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useMemo, useState } from "react";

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
      <div className="w-full min-w-0">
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
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Documents>;
type Story = StoryObj<typeof Documents>;
function Shell({
  admin,
  children,
}: {
  admin?: boolean;
  children: React.ReactNode;
}) {
  return (
    <SidebarProvider>
      <SidebarPortal>
        <Typography.Subtitle>
          {admin ? "Управление" : "Личный кабинет"}
        </Typography.Subtitle>
        {admin ? (
          <SidebarNavigation
            label="Управление"
            current="/admin/documents"
            items={[
              ["/admin/organizations", "Организации"],
              ["/admin/teachers", "Преподаватели"],
              ["/admin/documents", "Запросы документов"],
              ["/admin/courses", "Курсы"],
            ]}
          />
        ) : (
          <ProfileTab defaultValues={2} />
        )}
      </SidebarPortal>
      <Container component="main" className="flex-col gap-5 my-9">
        {children}
      </Container>
    </SidebarProvider>
  );
}
export const Inbox: Story = {
  args: { scenario: "inbox" },
  decorators: [
    (Story) => (
      <Shell>
        <Story />
      </Shell>
    ),
  ],
};
export const Empty: Story = { args: { scenario: "empty" } };
export const GroupsSelection: Story = { args: { scenario: "groups" } };

function AdminStory({ creation = false }: { creation?: boolean }) {
  const [{ client, documents }] = useState(() => {
    const audiences = new Map<number, string[]>([[1, ["РИ-32"]]]);
    const items: DocumentRequest[] = [assignment];
    return {
      client: new QueryClient(),
      documents: {
        groups: async () => [
          "РИ-32",
          "РИ-33, вечерняя",
          ...Array.from(
            { length: 15 },
            (_, i) => "Программная инженерия " + (i + 1),
          ),
        ],
        publish: async ({
          title,
          description,
          groups,
        }: Pick<DocumentRequest, "title" | "description"> & {
          groups: string[];
        }) => {
          const created = { title, description, id: items.length + 1 };
          audiences.set(
            created.id,
            groups.length ? groups : ["РИ-32", "РИ-33, вечерняя"],
          );
          items.unshift(created);
          return created;
        },
        published: async (page: number) => ({
          items: items.slice(
            (page - 1) * DOCUMENT_PAGE_SIZE,
            page * DOCUMENT_PAGE_SIZE,
          ),
          total: items.length,
        }),
        recipients: async (id: number, page: number) => {
          const groups = audiences.get(id) ?? [];
          const start = (page - 1) * DOCUMENT_PAGE_SIZE;
          return {
            items: groups
              .slice(start, start + DOCUMENT_PAGE_SIZE)
              .map((group_name, index) => ({
                student_id: start + index + 1,
                first_name: index % 2 ? "Александр" : "Ирина",
                last_name: index % 2 ? "Волков" : "Соколова",
                group_name,
                submitted_at: null,
              })),
            total: groups.length,
          };
        },
        response: async () => {
          throw new Error("Нет ответа");
        },
      },
    };
  });
  const [done, setDone] = useState(false);
  return (
    <QueryClientProvider client={client}>
      <ModalProvider>
        {creation ? (
          <div className="max-w-[700px] rounded-2xl mx-auto bg-white p-4 space-y-4">
            <h2 className="text-xl font-semibold">Новый запрос</h2>
            {done ? (
              <p role="status">Запрос опубликован</p>
            ) : (
              <Publish
                documents={documents}
                onPublished={() => setDone(true)}
              />
            )}
          </div>
        ) : (
          <Shell admin>
            <AdminDocuments documents={documents} />
          </Shell>
        )}
      </ModalProvider>
    </QueryClientProvider>
  );
}
export const Prototype: Story = { render: () => <AdminStory /> };
export const Creation: Story = { render: () => <AdminStory creation /> };

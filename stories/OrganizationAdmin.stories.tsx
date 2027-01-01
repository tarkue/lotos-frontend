import {
  initialSubscription,
  updateSubscription,
  domainResult,
  subscriptionView,
} from "../fixtures/organizations.mjs";
import type { ComponentProps } from "react";
import { expect, fireEvent, userEvent, within } from "storybook/test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  OrganizationPanel,
  type Subscription,
} from "@/src/features/organizations";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { useState } from "react";
import { Bell } from "lucide-react";
import { Header } from "@/src/widgets/header";
import {
  HeaderNavigation,
  ProfileRedirect,
} from "@/src/features/header-action";
import { RoleType } from "@/src/shared/api/enum/role-type.enum";
import { Sidebar, SidebarNavigation } from "@/src/shared/ui/sidebar";
import { Container } from "@/src/shared/ui/container";
import { Typography } from "@/src/shared/ui/typography";

const path = "/admin/organizations";
function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-base-gray text-black">
      <Header>
        <div className="flex min-w-0 items-center gap-1 min-[1280px]:gap-4">
          <HeaderNavigation pathname={path} role={RoleType.ADMIN} />
          <span className="grid size-11 place-items-center">
            <Bell aria-label="Уведомления" size={22} />
          </span>
          <ProfileRedirect path={path} />
        </div>
      </Header>
      <div className="flex flex-col pt-(--header-height) md:flex-row">
        <Sidebar>
          <Typography.Subtitle>Управление</Typography.Subtitle>
          <SidebarNavigation
            current={path}
            label="Управление"
            items={[
              [path, "Организации"],
              ["/admin/teachers", "Преподаватели"],
              ["/admin/documents", "Запросы документов"],
              ["/admin/courses", "Курсы"],
            ]}
          />
        </Sidebar>
        <div className="min-w-0 w-full px-2 md:px-4">
          <Container component="main" className="mt-9 flex-col gap-5 pb-6">
            {children}
          </Container>
        </div>
      </div>
    </div>
  );
}
function mockError(status: number, detail: string): never {
  throw { isAxiosError: true, response: { status, data: { detail } } };
}
function demoClient(): NonNullable<
  ComponentProps<typeof OrganizationPanel>["client"]
> {
  const school = {
    id: 1,
    name: "Школа Лотос",
    plan: "Plus" as const,
    features: { lecture_summaries: true, theme_versions: true },
  };
  const records = new Map<number, Subscription>();
  function domain(hostname: string) {
    const result = domainResult(hostname);
    if (result.hostname === undefined)
      mockError(result.status, result.detail ?? "");
    return { hostname: result.hostname };
  }
  return {
    current: async () => school,
    readSubscription: async (id = 1) => {
      if (id === 404 || id === 403 || id === 503) mockError(id, "");
      if (id === 408) return new Promise(() => {});
      return subscriptionView(records.get(id) ?? initialSubscription(id));
    },
    createOrganization: async (name, hostname) => {
      domain(hostname);
      return { id: 42, name, plan: "Default" };
    },
    addDomain: async (_, hostname) => domain(hostname),
    assignRole: async (tenant_id, user_id, role) => {
      if (user_id === 404) mockError(404, "Account not found");
      return { tenant_id, user_id, role };
    },
    saveSubscription: async (s, data) => {
      const current =
        records.get(s.tenant_id) ?? initialSubscription(s.tenant_id);
      if (s.tenant_id === 409 && !records.has(s.tenant_id)) {
        records.set(
          409,
          subscriptionView({
            ...current,
            plan: "Pro",
            revision: current.revision + 1,
          }),
        );
        mockError(409, "Subscription changed; reload before updating");
      }
      const saved = updateSubscription(current, {
        ...data,
        expected_revision: s.revision,
      });
      if (!saved)
        mockError(409, "Subscription changed; reload before updating");
      records.set(s.tenant_id, saved);
      return saved;
    },
  };
}
function Admin() {
  const [cache] = useState(() => new QueryClient());
  const [client] = useState(demoClient);
  return (
    <Shell>
      <QueryClientProvider client={cache}>
        <OrganizationPanel userId={1} client={client} manage />
      </QueryClientProvider>
    </Shell>
  );
}
export default {
  title: "Organizations/Admin",
  component: Admin,
  parameters: { layout: "fullscreen" },
} satisfies Meta<typeof Admin>;
type Story = StoryObj<typeof Admin>;
export const Current: Story = {};
function openOrganization(id: number): NonNullable<Story["play"]> {
  return async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = await canvas.findByRole("textbox", {
      name: "ID организации",
    });
    fireEvent.change(input, { target: { value: String(id) } });
    await userEvent.click(canvas.getByRole("button", { name: "Открыть" }));
  };
}
export const Missing: Story = { play: openOrganization(404) };
export const Loading: Story = { play: openOrganization(408) };
export const Denied: Story = { play: openOrganization(403) };
export const Unavailable: Story = { play: openOrganization(503) };
export const Member: Story = {
  play: async (context) => {
    await openOrganization(24)(context);
    const canvas = within(context.canvasElement);
    await canvas.findByRole("heading", { name: /ID 24/ });
    await userEvent.click(
      canvas.getByRole("button", { name: "К роли участника" }),
    );
    await userEvent.type(canvas.getByLabelText("ID пользователя"), "57");
  },
};
function assignMember(userId: string): NonNullable<Story["play"]> {
  return async (context) => {
    await Member.play!(context);
    const canvas = within(context.canvasElement);
    const user = canvas.getByLabelText("ID пользователя");
    await userEvent.clear(user);
    await userEvent.type(user, userId);
    await userEvent.click(canvas.getByText("Преподаватель"));
    await userEvent.click(
      canvas.getByRole("button", { name: "Назначить роль" }),
    );
  };
}
export const UserError: Story = { play: assignMember("404") };
export const Success: Story = {
  play: async (context) => {
    await assignMember("57")(context);
    const canvas = within(context.canvasElement);
    await expect(
      await canvas.findByText(/57 · Преподаватель.*24/),
    ).toBeVisible();
  },
};
export const Create: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      await canvas.findByRole("button", { name: "Новая организация" }),
    );
  },
};
export const Conflict: Story = {
  play: async (context) => {
    await openOrganization(409)(context);
    const canvas = within(context.canvasElement);
    await canvas.findByRole("heading", { name: /ID 409/ });
    await userEvent.click(canvas.getByText("Тариф и срок подписки"));
    await userEvent.click(
      canvas.getByRole("button", { name: "Сохранить подписку" }),
    );
  },
};

export const Retry: Story = {
  play: async (context) => {
    await Conflict.play!(context);
    const canvas = within(context.canvasElement);
    await userEvent.click(
      await canvas.findByRole("button", { name: "Обновить подписку" }),
    );
    await canvas.findByText(/Подписка Pro/);
    await userEvent.click(canvas.getByText("Тариф и срок подписки"));
    await userEvent.click(canvas.getByRole("combobox", { name: "Тариф" }));
    await userEvent.click(await canvas.findByRole("option", { name: "Plus" }));
    await userEvent.click(
      canvas.getByRole("button", { name: "Сохранить подписку" }),
    );
    await expect(await canvas.findByText("Подписка сохранена.")).toBeVisible();
  },
};

export const RecentActions: Story = {
  play: async (context) => {
    await Create.play!(context);
    const canvas = within(context.canvasElement);
    const create = within(
      canvas.getByRole("form", { name: "Новая организация" }),
    );
    fireEvent.change(create.getByLabelText("Название организации"), {
      target: { value: "Лицей Урал" },
    });
    fireEvent.change(create.getByLabelText(/Домен без/), {
      target: { value: "ural.example.test" },
    });
    await userEvent.click(create.getByRole("button"));
    await canvas.findByRole("heading", { name: /Лицей Урал.*42/ });
    await userEvent.click(
      canvas.getByRole("button", { name: "Новая организация" }),
    );
    await userEvent.click(canvas.getByText("Добавить домен"));
    const domain = within(canvas.getByRole("form", { name: "Добавить домен" }));
    fireEvent.change(domain.getByLabelText(/Домен без/), {
      target: { value: "campus.example.test" },
    });
    await userEvent.click(domain.getByRole("button"));
    await canvas.findByText("campus.example.test");
    await userEvent.click(canvas.getByText("Добавить домен"));
    await userEvent.click(
      canvas.getByRole("button", { name: "К роли участника" }),
    );
    fireEvent.change(canvas.getByLabelText("ID пользователя"), {
      target: { value: "57" },
    });
    await userEvent.click(canvas.getByText("Преподаватель"));
    await userEvent.click(
      canvas.getByRole("button", { name: "Назначить роль" }),
    );
    const recent = within(
      canvas.getByRole("region", { name: "Последние действия в этой вкладке" }),
    );
    await expect(await recent.findByText(/Преподаватель.*57/)).toBeVisible();
    await userEvent.click(canvas.getByText("Назначить роль участнику"));
    canvas
      .getByRole("heading", { name: "Организации" })
      .scrollIntoView({ block: "center" });
  },
};

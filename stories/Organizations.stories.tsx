import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Overview, type Subscription } from "@/src/features/organizations";

const gib = 2 ** 30;
const value: Subscription = {
  tenant_id: 24,
  revision: 2,
  plan: "Plus",
  effective_plan: "Plus",
  status: "active",
  starts_at: "2026-01-01T00:00:00Z",
  ends_at: null,
  features: { lecture_summaries: true, theme_versions: true },
  storage: {
    used_bytes: 8 * gib,
    reserved_bytes: gib,
    available_bytes: 11 * gib,
    limit_bytes: 20 * gib,
    over_quota: false,
  },
};
const meta = {
  title: "Organizations/Subscription",
  component: Overview,
  args: { name: "Школа Лотос", value },
} satisfies Meta<typeof Overview>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Active: Story = {};
export const Suspended: Story = {
  args: {
    name: "Региональный центр дополнительного образования и подготовки преподавателей",
    value: {
      ...value,
      status: "suspended",
      effective_plan: "Default",
      features: { lecture_summaries: false, theme_versions: false },
      storage: {
        ...value.storage,
        limit_bytes: 5 * gib,
        available_bytes: 0,
        over_quota: true,
      },
    },
  },
};
export const Full: Story = {
  args: {
    value: {
      ...value,
      storage: { ...value.storage, used_bytes: 19 * gib, available_bytes: 0 },
    },
  },
};

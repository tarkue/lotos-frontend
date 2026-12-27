import {
  initialSubscription,
  subscriptionView,
} from "../fixtures/organizations.mjs";
import type { Meta, StoryObj } from "@storybook/nextjs-vite";
import { Overview, type Subscription } from "@/src/features/organizations";

const gib = 2 ** 30;
const value = subscriptionView(initialSubscription(24));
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
      storage: { ...value.storage, used_bytes: 19.5 * gib, available_bytes: 0 },
    },
  },
};

const fallbackPlan: Subscription = {
  ...value,
  effective_plan: "Default",
  features: { lecture_summaries: false, theme_versions: false },
  storage: {
    ...value.storage,
    used_bytes: 2 * gib,
    limit_bytes: 5 * gib,
    available_bytes: 2.5 * gib,
  },
};
export const Scheduled: Story = {
  args: {
    value: {
      ...fallbackPlan,
      starts_at: "2099-01-01T00:00:00Z",
      status: "scheduled",
    },
  },
};
export const Expired: Story = {
  args: {
    value: {
      ...fallbackPlan,
      starts_at: "2024-01-01T00:00:00Z",
      ends_at: "2025-01-01T00:00:00Z",
      status: "expired",
    },
  },
};

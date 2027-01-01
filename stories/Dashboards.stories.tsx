import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { expect, userEvent, within } from "storybook/test";
import { DashboardContent, DashboardLayout } from "@/src/pages/dashboards";
import {
  dashboard,
  overQuotaDashboard,
  inactiveTimeline,
} from "../fixtures/dashboards.mjs";
import type { ComponentProps } from "react";
import { useState } from "react";
type Bucket = ComponentProps<typeof DashboardContent>["bucket"];

const meta = {
  title: "Страницы/Аналитика",
  parameters: { layout: "fullscreen" },
} satisfies Meta;
export default meta;
function Preview({
  view,
  empty = false,
  state = "ready",
}: {
  view: ComponentProps<typeof DashboardContent>["view"];
  empty?: boolean;
  state?: string;
}) {
  const [bucket, setBucket] = useState<Bucket>(
    state === "weekly" ? "week" : "day",
  );
  const [course, setCourse] = useState("");
  const [status, setStatus] = useState(state);
  const data =
    status === "quota"
      ? overQuotaDashboard()
      : dashboard(view, bucket, course, empty);
  if ("timeline" in data && status === "single")
    data.timeline = data.timeline.slice(1, 2);
  if ("timeline" in data && status === "busy" && data.timeline[1])
    data.timeline[1].average_grade = 0;
  if ("timeline" in data && status === "ungraded")
    data.timeline = data.timeline.map((period) => ({
      ...period,
      average_grade: null,
    }));
  if ("timeline" in data && status === "zero")
    data.timeline = data.timeline.map((period, i) =>
      i === 1
        ? { ...period, active_students: 0, average_grade: 0, average_test_score: 0 }
        : period,
    );
  if ("timeline" in data && status === "inactive")
    data.timeline = inactiveTimeline(data.timeline);
  const overview = dashboard(view, bucket, undefined, empty);
  return (
    <DashboardLayout>
      <DashboardContent
        {...{ view, bucket, setBucket, course, setCourse }}
        courses={Array.isArray(overview.courses) ? overview.courses : []}
        busy={status === "busy"}
        data={status === "loading" ? undefined : data}
        error={status === "error" ? "Сервис временно недоступен" : undefined}
        retry={() => setStatus("ready")}
      />
    </DashboardLayout>
  );
}
export const Student: StoryObj = { render: () => <Preview view="student" /> };
export const Teacher: StoryObj = { render: () => <Preview view="teacher" /> };
export const Organization: StoryObj = {
  render: () => <Preview view="organization" />,
};
export const Empty: StoryObj = {
  render: () => <Preview view="student" empty />,
};

export const Loading: StoryObj = {
  render: () => <Preview view="student" state="loading" />,
};
export const ErrorRetry: StoryObj = {
  render: () => <Preview view="teacher" state="error" />,
};
export const OverQuota: StoryObj = {
  render: () => <Preview view="organization" state="quota" />,
};

export const SinglePeriod: StoryObj = {
  render: () => <Preview view="student" state="single" />,
};
export const Updating: StoryObj = {
  render: () => <Preview view="student" state="busy" />,
};

export const Ungraded: StoryObj = {
  render: () => <Preview view="student" state="ungraded" />,
};
export const ZeroGrade: StoryObj = {
  render: () => <Preview view="student" state="zero" />,
};
export const ZeroActivity: StoryObj = {
  render: () => <Preview view="teacher" state="zero" />,
};

export const InactiveGroup: StoryObj = {
  render: () => <Preview view="teacher" state="inactive" />,
};

export const InactiveStudent: StoryObj = {
  render: () => <Preview view="student" state="inactive" />,
};

const openPeriods: StoryObj["play"] = async ({ canvasElement }) => {
  const canvas = within(canvasElement);
  const toggle = canvas.getByRole("button", { name: "Данные по периодам" });
  await userEvent.click(toggle);
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(canvas.getByRole("table")).toBeVisible();
};

export const ZeroAndMissingPeriods: StoryObj = {
  render: () => <Preview view="student" state="zero" />,
  play: async (context) => {
    await openPeriods(context);
    const rows = within(context.canvasElement).getAllByRole("row");
    await expect(within(rows[1]).getAllByRole("cell", { name: "—" })).toHaveLength(2);
    await expect(within(rows[2]).getByRole("cell", { name: "0" })).toBeVisible();
    await expect(within(rows[2]).getByRole("cell", { name: "0%" })).toBeVisible();
  },
};

export const TeacherPeriods: StoryObj = {
  render: () => <Preview view="teacher" />,
  play: openPeriods,
};

export const InactivePeriods: StoryObj = {
  render: () => <Preview view="teacher" state="inactive" />,
  play: openPeriods,
};

export const WeeklyDetails: StoryObj = {
  render: () => <Preview view="student" state="weekly" />,
  parameters: { viewport: { defaultViewport: "mobile1" } },
  play: openPeriods,
};

"use client";
import { useSearchParams } from "next/navigation";
import { Suspense, useState, type ReactNode } from "react";
import { Endpoint } from "@/src/shared/models/endpoint-enum";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api, getApiErrorMessage } from "@/src/shared/api";
import { useAuth } from "@/src/shared/api/context/auth-context";
import { RoleType } from "@/src/shared/api/exports";
import { Button } from "@/src/shared/ui/button";
import { Container } from "@/src/shared/ui/container";
import { DashboardFilter } from "./filter";
import { Report } from "./report";
import type {
  Bucket,
  StudentDashboard,
  TeacherDashboard,
  OrganizationDashboard,
} from "./types";

const views = {
  [RoleType.STUDENT]: "student",
  [RoleType.TEACHER]: "teacher",
  [RoleType.ADMIN]: "organization",
} as const;
const labels = {
  student: "Моя учёба",
  teacher: "Мои ученики",
  organization: "Организация",
};
type View = keyof typeof labels;
export type Dashboard =
  StudentDashboard | TeacherDashboard | OrganizationDashboard;

export function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <Container
      component="main"
      className="flex-col pt-9 pb-8 text-black [overflow-wrap:anywhere]"
    >
      {children}
    </Container>
  );
}

export default function Dashboards() {
  const { user, isLoading, role } = useAuth();
  return (
    <DashboardLayout>
      {isLoading ? (
        <p role="status">Загрузка профиля…</p>
      ) : user && role && views[role] ? (
        <Suspense fallback={<p role="status">Загрузка аналитики…</p>}>
          <DashboardPage
            key={user.id + "-" + role}
            userId={user.id}
            view={views[role]}
          />
        </Suspense>
      ) : (
        <Link href={Endpoint.LOGIN} className="underline">
          Войдите, чтобы посмотреть аналитику
        </Link>
      )}
    </DashboardLayout>
  );
}

function hasFilters(course: string, bucket: Bucket) {
  return !!course || bucket !== "day";
}
function DashboardPage({ userId, view }: { userId: number; view: View }) {
  const params = useSearchParams();
  const requested = params?.get("course_id") ?? "";
  const course =
    view !== "organization" &&
    /^[1-9]\d*$/.test(requested) &&
    Number(requested) <= 2147483647
      ? requested
      : "";
  const step = params?.get("bucket");
  const bucket =
    view !== "organization" && (step === "week" || step === "month")
      ? step
      : "day";
  // A retry can span the overview and the selected course. Only the query
  // snapshot determines when loading ends, never the refetch promise.
  const [retryRequested, setRetryRequested] = useState(false);
  function updateFilter(key: string, value: string) {
    setRetryRequested(false);
    const next = new URL(window.location.href);
    if (value) next.searchParams.set(key, value);
    else next.searchParams.delete(key);
    next.hash = "";
    window.history.replaceState(null, "", next);
  }
  const setCourse = (value: string) => updateFilter("course_id", value);
  const setBucket = (value: Bucket) =>
    updateFilter("bucket", value === "day" ? "" : value);
  const url = "/dashboards/" + view;
  const overview = useQuery({
    queryKey: ["dashboards", userId, view],
    queryFn: ({ signal }) => api.request<Dashboard>({ url, signal }),
    retry: false,
    gcTime: 0,
  });
  const filtered = hasFilters(course, bucket);
  const detail = useQuery<StudentDashboard | TeacherDashboard>({
    queryKey: ["dashboards", userId, view, course, bucket],
    placeholderData: (prev, query) =>
      query?.queryKey[3] === course
        ? prev
        : !course && overview.data && !("tenant_id" in overview.data)
          ? overview.data
          : undefined,
    enabled: filtered && overview.isSuccess,
    queryFn: ({ signal }) =>
      api.request<StudentDashboard | TeacherDashboard>({
        url,
        signal,
        params: { course_id: course || undefined, bucket },
      }),
    retry: false,
    gcTime: 0,
  });
  const result = filtered && overview.isSuccess ? detail : overview;
  const courses =
    overview.data && !("tenant_id" in overview.data)
      ? overview.data.courses
      : [];
  return (
    <DashboardContent
      {...{ view, courses, course, setCourse, bucket, setBucket }}
      data={result.data}
      busy={result.isPlaceholderData}
      error={result.isError ? getApiErrorMessage(result.error) : undefined}
      retrying={
        retryRequested &&
        (result.isPending ||
          result.isPlaceholderData ||
          (result.isError && result.isFetching))
      }
      retry={() => {
        setRetryRequested(true);
        return result.refetch();
      }}
    />
  );
}

export function DashboardContent({
  view,
  courses,
  course,
  setCourse,
  bucket,
  setBucket,
  data,
  error,
  retry,
  retrying = false,
  busy,
}: {
  view: View;
  courses: StudentDashboard["courses"];
  course: string;
  setCourse: (v: string) => void;
  bucket: Bucket;
  setBucket: (v: Bucket) => void;
  data?: Dashboard;
  error?: string;
  retrying?: boolean;
  retry: () => Promise<unknown> | void;
  busy?: boolean;
}) {
  const options = [
    { value: "", label: "Все курсы" },
    ...courses.map((c) => ({ value: String(c.course_id), label: c.title })),
  ];
  const filtered = hasFilters(course, bucket);
  return (
    <div className="grid min-w-0 grid-cols-1 gap-4 sm:gap-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-semibold">Аналитика</h1>
          <p className="mt-1 text-base-dark-gray">
            {labels[view]}
            {!error && data && !("tenant_id" in data) && (
              <>
                {" "}
                ·{" "}
                <a
                  href="#dashboard-tasks"
                  className="inline-flex min-h-11 items-center text-primary underline hover:text-primary-hover"
                >
                  {"students" in data
                    ? `На проверке: ${data.pending_count}`
                    : `Долги: ${data.debts.length}`}
                </a>
              </>
            )}
          </p>
        </div>
        {view !== "organization" && (
          <div className="grid min-w-0 gap-1 text-sm sm:w-96">
            <label htmlFor="dashboard-course">Курс</label>
            <DashboardFilter
              inputId="dashboard-course"
              instanceId="dashboard-course"
              options={options}
              value={options.find((o) => o.value === course) ?? null}
              placeholder="Выберите курс"
              noOptionsMessage={() => "Курс не найден"}
              onChange={(option) => {
                if (option) {
                  setCourse(option.value);
                }
              }}
            />
          </div>
        )}
      </header>
      {error || retrying ? (
        <div role="alert" className="grid justify-items-start gap-3">
          {retrying ? "Загрузка аналитики…" : error}
          <Button
            className="focus:ring-2 focus:ring-primary focus:ring-offset-2"
            aria-disabled={retrying}
            onClick={() => {
              if (!retrying) void retry();
            }}
          >
            Повторить
          </Button>
          {filtered && (
            <Button
              variant="ghost"
              onClick={() => {
                setCourse("");
                setBucket("day");
              }}
            >
              Сбросить фильтры
            </Button>
          )}
        </div>
      ) : data ? (
        <Report
          selected={bucket}
          busy={busy}
          data={data}
          onBucket={setBucket}
        />
      ) : (
        <p role="status">Загрузка аналитики…</p>
      )}
    </div>
  );
}

"use client";
import { useState } from "react";
import { Endpoint } from "@/src/shared/models/endpoint-enum";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api, getApiErrorMessage } from "@/src/shared/api";
import { useAuth } from "@/src/shared/api/context/auth-context";
import { RoleType } from "@/src/shared/api/exports";
import { Button } from "@/src/shared/ui/button";
import { Report, selectStyle } from "./report";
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

export default function Dashboards() {
  const { user, isLoading, role } = useAuth();
  return (
    <main className="mx-auto max-w-6xl px-4 py-8 text-dark-gray [overflow-wrap:anywhere]">
      {isLoading ? (
        <p role="status">Загрузка профиля…</p>
      ) : user && role && views[role] ? (
        <DashboardPage
          key={user.id + "-" + role}
          userId={user.id}
          view={views[role]}
        />
      ) : (
        <Link href={Endpoint.LOGIN} className="underline">
          Войдите, чтобы посмотреть аналитику
        </Link>
      )}
    </main>
  );
}

function hasFilters(course: string, bucket: Bucket) {
  return !!course || bucket !== "day";
}
function DashboardPage({ userId, view }: { userId: number; view: View }) {
  const [course, setCourse] = useState("");
  const [bucket, setBucket] = useState<Bucket>("day");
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
  const result = filtered && !overview.isError ? detail : overview;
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
      retry={() => result.refetch()}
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
  retry: () => Promise<unknown> | void;
  busy?: boolean;
}) {
  const [retrying, setRetrying] = useState(false);
  const filtered = hasFilters(course, bucket);
  return (
    <div className="grid gap-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-3xl font-semibold">Аналитика</h1>
          <p className="mt-1 text-slate-600">{labels[view]}</p>
        </div>
        {view !== "organization" && (
          <label className="grid min-w-0 gap-1 text-sm sm:w-80">
            Курс
            <select
              className={selectStyle}
              value={course}
              onChange={(e) => {
                setRetrying(false);
                setCourse(e.target.value);
              }}
            >
              <option value="">Все курсы</option>
              {courses.map((c) => (
                <option key={c.course_id} value={c.course_id}>
                  {c.title}
                </option>
              ))}
            </select>
          </label>
        )}
      </header>
      {error || retrying ? (
        <div role="alert" className="grid justify-items-start gap-3">
          {retrying ? "Загрузка аналитики…" : error}
          <Button
            className="focus:ring-2 focus:ring-primary focus:ring-offset-2"
            aria-disabled={retrying}
            onClick={async () => {
              if (retrying) return;
              setRetrying(true);
              try {
                await retry();
              } finally {
                setRetrying(false);
              }
            }}
          >
            Повторить
          </Button>
          {filtered && (
            <button
              className="min-h-11 underline"
              onClick={() => {
                setRetrying(false);
                setCourse("");
                setBucket("day");
              }}
            >
              Сбросить фильтры
            </button>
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

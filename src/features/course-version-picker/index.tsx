"use client";
import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { GitBranch, Plus } from "lucide-react";
import {
  courseVersion,
  courseHref,
  isVersionLesson,
  versionHistory,
} from "@/src/entity/course-version";
import { useAuth } from "@/src/shared/api/context/auth-context";
import { RoleType } from "@/src/shared/api/enum/role-type.enum";
import { allowNavigation } from "@/src/shared/hooks/navigation-guard";
import { Select } from "@/src/shared/ui/select";
import { Button } from "@/src/shared/ui/button";
import { PreparationDialog } from "./preparation-dialog";

export function CourseVersionPicker({ courseId }: { courseId: number }) {
  const { user, role } = useAuth();
  if (!user || (role !== RoleType.ADMIN && role !== RoleType.TEACHER))
    return null;
  return (
    <Picker
      key={courseId}
      course={courseId}
      user={user.id}
      admin={role === RoleType.ADMIN}
    />
  );
}

function Picker({
  course,
  user,
  admin,
}: {
  course: number;
  user: number;
  admin: boolean;
}) {
  const router = useRouter();
  const [preparing, setPreparing] = useState(false);
  function navigate(href: string) {
    if (allowNavigation(href)) router.push(href);
  }
  const root = "/catalog/courses/" + course;
  const params = useSearchParams();
  const pathname = usePathname() ?? root;
  const lesson = isVersionLesson(pathname, root);
  const selected =
    params?.get("version") === "new" ? "draft" : courseVersion(params);
  // Position-only keys cannot identify the same object in another snapshot.
  const section =
    pathname === root + "/settings" ||
    pathname.startsWith(root + "/settings/") ||
    pathname === root + "/announcements" ||
    pathname === "/catalog/journal/" + course ||
    pathname === "/catalog/bank/" + course;
  const destination =
    section || (lesson && !pathname.includes("/p")) ? pathname : root;
  const [open, setOpen] = useState(false);
  const archive = !!selected && /^\d+$/.test(selected);
  const history = useQuery({
    ...versionHistory(user, course),
    enabled: open || archive,
  });
  const current = { value: "", label: "Текущий курс" };
  const draft = { value: "draft", label: "Черновик" };
  const action = admin
    ? { value: "new", label: "Создать версию" }
    : { value: "prepare", label: "Подготовить версию" };
  const options = [
    current,
    draft,
    action,
    ...(history.data ?? []).map((v) => ({
      value: String(v.id),
      label: "Версия " + v.number,
      message: v.message,
    })),
  ];
  const selectedOption = archive
    ? (options.find((o) => o.value === selected) ?? {
        value: selected,
        label: "Архив курса",
      })
    : selected
      ? draft
      : current;
  return (
    <div className="min-w-0 text-base/6 text-black">
      <Select
        aria-label="Версия курса"
        isSearchable={false}
        options={options}
        value={selectedOption}
        onMenuOpen={() => setOpen(true)}
        onMenuClose={() => setOpen(false)}
        menuPortalTarget={
          typeof document === "undefined" ? undefined : document.body
        }
        menuPosition="fixed"
        menuPlacement="auto"
        maxMenuHeight={288}
        styles={{
          control: (base) => ({ ...base, minHeight: 38 }),
          menuPortal: (base) => ({ ...base, zIndex: 60 }),
        }}
        isLoading={open && history.isFetching}
        formatOptionLabel={(option, { context }) => (
          <span
            className={
              "flex min-w-0 items-center gap-2 text-base/6 " +
              (option.value === action.value
                ? "font-semibold text-primary-hover"
                : "text-black")
            }
          >
            {context === "value" ? (
              <GitBranch size={16} aria-hidden />
            ) : option.value === action.value ? (
              <Plus className="shrink-0" size={16} aria-hidden />
            ) : null}
            <span className="min-w-0">
              {option.label}
              {context === "menu" &&
                "message" in option &&
                typeof option.message === "string" &&
                option.message && (
                  <span className="line-clamp-2 text-dark-gray wrap-anywhere">
                    {option.message}
                  </span>
                )}
            </span>
          </span>
        )}
        onChange={(option) => {
          if (!option) return;
          if (option.value === "prepare") {
            setPreparing(true);
            return;
          }
          navigate(
            courseHref(
              option.value === "new" && section ? root : destination,
              params,
              option.value,
            ),
          );
        }}
      />
      {!admin && preparing && (
        <PreparationDialog
          close={() => setPreparing(false)}
          openDraft={() => {
            if (selected === "draft" && !section) {
              document.getElementById("draft")?.focus();
              return;
            }
            navigate(courseHref(destination, params, "draft"));
          }}
        />
      )}
      {history.isError && (
        <Button
          variant="secondary"
          size="small"
          className="mt-1 w-full whitespace-normal"
          onClick={() => history.refetch()}
        >
          Повторить загрузку версий
        </Button>
      )}
    </div>
  );
}

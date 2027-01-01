"use client";
import { usePathname, useRouter } from "next/navigation";
import type { CourseCardResponseDTO } from "@/src/shared/api/exports";
import { formatEndpoint } from "@/src/shared/libs/endpoint";
import { Endpoint } from "@/src/shared/models/endpoint-enum";
import { NativeSelect } from "@/src/shared/ui/native-select";
import { SidebarNavigation, SidebarPortal } from "@/src/shared/ui/sidebar";
import { Typography } from "@/src/shared/ui/typography";

export function ProgressTeacherSidebar({
  courses,
}: {
  courses: CourseCardResponseDTO[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const titles = new Set<string>();
  const duplicates = new Set<string>();
  for (const { title } of courses) {
    if (titles.has(title)) duplicates.add(title);
    titles.add(title);
  }
  const items = courses.map(
    ({ id, title }) =>
      [
        formatEndpoint(Endpoint.PROGRESS_COURSE, [id]),
        duplicates.has(title) ? title + " №" + id : title,
      ] as const,
  );
  return (
    <SidebarPortal>
      <div className="hidden md:grid gap-3">
        <Typography.Subtitle className="px-3 text-black">
          По вашим курсам
        </Typography.Subtitle>
        <SidebarNavigation
          label="Прогресс по курсам"
          current={pathname}
          items={items}
        />
      </div>
      <NativeSelect
        className="md:hidden"
        aria-label="Курс"
        value={pathname ?? ""}
        onChange={(event) => router.push(event.target.value)}
      >
        {!items.some(([href]) => href === pathname) && (
          <option value={pathname ?? ""} disabled>
            Выберите курс
          </option>
        )}
        {items.map(([href, title]) => (
          <option key={href} value={href}>
            {title}
          </option>
        ))}
      </NativeSelect>
    </SidebarPortal>
  );
}

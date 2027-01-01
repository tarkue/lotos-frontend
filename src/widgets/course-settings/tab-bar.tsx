"use client";
import { useSearchParams } from "next/navigation";
import { courseHref, courseVersion } from "@/src/entity/course-version";
import Link from "next/link";
import { cn } from "@/src/shared/libs/utils";
import { TabElementVariant } from "@/src/shared/ui/tab";
import { Typography } from "@/src/shared/ui/typography";

const sections = { about: "Основные", theme: "Оформление" };

export function CourseSettingsTabBar({
  courseId,
  active,
}: {
  courseId: number;
  active: keyof typeof sections;
}) {
  const params = useSearchParams();
  return (
    <>
      <Typography.Heading className="[overflow-wrap:anywhere] max-sm:text-2xl max-sm:leading-normal sm:text-3xl sm:leading-9">
        Настройки
      </Typography.Heading>
      <nav
        aria-label="Разделы настроек"
        className="flex w-full max-w-sm flex-wrap gap-1 rounded-xl bg-white p-1"
      >
        {Object.entries(sections).map(([route, title]) => (
          <Link
            key={route}
            href={courseHref(
              `/catalog/courses/${courseId}/settings/${route}`,
              params,
              courseVersion(params),
            )}
            aria-current={active === route ? "page" : undefined}
            className={cn(
              TabElementVariant({ isActive: active === route }),
              "h-auto w-auto min-h-10 flex-1 basis-auto scroll-mb-1 scroll-mt-[calc(var(--header-height)+8px)] whitespace-normal px-2 py-1 text-[length:1rem] font-semibold text-dark-gray [overflow-wrap:anywhere] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary-hover aria-[current]:bg-primary aria-[current]:text-white",
            )}
          >
            {title}
          </Link>
        ))}
      </nav>
    </>
  );
}

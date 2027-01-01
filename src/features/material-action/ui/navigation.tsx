import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import Link from "next/link";
import type { Material } from "@/src/entity/material";
import { lessonHref } from "@/src/entity/material";
import { buttonVariants } from "@/src/shared/ui/button";
import { Icon } from "@/src/shared/ui/icon";
import type { MaterialActionProps } from "../models/material-action";

function LessonLink({
  courseId,
  target,
  version,
  back = false,
}: {
  courseId: string;
  target?: Material;
  version?: string;
  back?: boolean;
}) {
  const params = useSearchParams();
  const moduleId = target?.module_id ?? target?.module?.id;
  if (!target || target.is_locked || !moduleId) return null;
  return (
    <Link
      className={buttonVariants({
        variant: back ? "secondary" : "primary",
        className: back
          ? "hover:bg-base-sunken px-3"
          : "hover:bg-primary-hover px-3",
      })}
      href={
        lessonHref(courseId, moduleId, target.id, version, params) +
        "#lesson-heading"
      }
    >
      {back && <Icon glyph="arrow-left" color="black" size="20" />}
      {back ? "Назад" : "Дальше"}
      {!back && <Icon glyph="arrow-right" color="white" size="20" />}
    </Link>
  );
}
export function NavigationMaterialAction({
  material,
  courseId,
  prevMaterial,
  nextMaterial,
  version,
}: MaterialActionProps & { version?: string }) {
  useEffect(() => {
    // The module list mounts above the heading after the initial mobile layout.
    if (location.hash !== "#lesson-heading") return;
    const heading = document.getElementById("lesson-heading");
    if (!heading) return;
    const align = () => {
      const current = document.querySelector<HTMLAnchorElement>(
        'aside a[aria-current="page"]',
      );
      if (current?.pathname !== location.pathname) return false;
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
      heading.scrollIntoView({ block: "start", behavior: "instant" });
      return true;
    };
    if (align()) return;
    const observer = new MutationObserver(() => {
      if (align()) observer.disconnect();
    });
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["aria-current"],
    });
    return () => observer.disconnect();
  }, [material.id]);
  return (
    <div className="flex flex-wrap gap-2 justify-between items-center">
      <LessonLink
        version={version}
        courseId={courseId}
        target={prevMaterial}
        back
      />
      <LessonLink version={version} courseId={courseId} target={nextMaterial} />
    </div>
  );
}

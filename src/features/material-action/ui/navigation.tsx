import { useEffect } from "react";
import Link from "next/link";
import type { Material } from "@/src/entity/material";
import { formatEndpoint } from "@/src/shared/libs/endpoint";
import { Endpoint } from "@/src/shared/models/endpoint-enum";
import { buttonVariants } from "@/src/shared/ui/button";
import { Icon } from "@/src/shared/ui/icon";
import type { MaterialActionProps } from "../models/material-action";

function LessonLink({
  courseId,
  target,
  back = false,
}: {
  courseId: string;
  target?: Material;
  back?: boolean;
}) {
  if (!target || target.is_locked) return null;
  return (
    <Link
      className={buttonVariants({
        variant: back ? "secondary" : "primary",
        className: back
          ? "hover:bg-base-sunken px-3"
          : "hover:bg-primary-hover px-3",
      })}
      href={
        formatEndpoint(Endpoint.MATERIAL, [
          courseId,
          target.module_id ?? target.module?.id,
          target.id,
        ]) + "#lesson-heading"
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
}: MaterialActionProps) {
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
      <LessonLink courseId={courseId} target={prevMaterial} back />
      <LessonLink courseId={courseId} target={nextMaterial} />
    </div>
  );
}

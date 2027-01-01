"use client";
import { useSearchParams } from "next/navigation";
import { lessonHref } from "../../models/lesson-href";
import { ScrollArea } from "@/src/shared/ui/scroll-area";

import { MaterialCard } from "../card";
import { MaterialListProps } from "./props";

export const MaterialList = ({
  materials,
  version,
  courseId,
  currentId,
  linkToHeading,
  moduleId,
}: MaterialListProps) => {
  const params = useSearchParams();
  if (!materials || courseId === undefined || moduleId === undefined)
    return null;
  const cards = [...materials]
    .sort((a, b) => a.position - b.position)
    .map((material) => (
      <MaterialCard
        material={material}
        key={material.id}
        current={
          currentId === undefined ? undefined : material.id === currentId
        }
        href={
          lessonHref(courseId, moduleId, material.id, version, params) +
          (linkToHeading ? "#lesson-heading" : "")
        }
      />
    ));
  return (
    <ScrollArea className="h-full overflow-y-hidden w-full pr-3">
      {cards}
    </ScrollArea>
  );
};

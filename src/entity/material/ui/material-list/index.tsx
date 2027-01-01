import { formatEndpoint } from "@/src/shared/libs/endpoint";
import { Endpoint } from "@/src/shared/models/endpoint-enum";
import { ScrollArea } from "@/src/shared/ui/scroll-area";

import { MaterialCard } from "../card";
import { MaterialListProps } from "./props";

export const MaterialList = ({
  materials,
  inline,
  courseId,
  currentId,
  linkToHeading,
  moduleId,
}: MaterialListProps) => {
  let cards;
  if (inline) {
    cards = [...inline]
      .sort((a, b) => a.position - b.position)
      .map((item) => (
        <MaterialCard key={item.position} material={item} body={item.body} />
      ));
  } else {
    if (!materials || courseId === undefined || moduleId === undefined)
      return null;
    cards = [...materials]
      .sort((a, b) => a.position - b.position)
      .map((material) => (
        <MaterialCard
          material={material}
          key={material.id}
          current={
            currentId === undefined ? undefined : material.id === currentId
          }
          href={
            formatEndpoint(Endpoint.MATERIAL, [
              courseId,
              moduleId,
              material.id,
            ]) + (linkToHeading ? "#lesson-heading" : "")
          }
        />
      ));
  }
  return (
    <ScrollArea className="h-full overflow-y-hidden w-full pr-3">
      {cards}
    </ScrollArea>
  );
};
